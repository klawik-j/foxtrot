// Child process started by lib/heic.ts: HEIC on stdin, a downscaled RGB TIFF on stdout.
//
// sharp's prebuilt libvips cannot decode HEVC, so the pixels come from libheif compiled to
// WebAssembly. WebAssembly memory is never returned to the system, which the API cannot
// afford on a 512 MiB instance, hence a process of its own.
//
//   node heic-worker.js <max-edge> <max-megapixels-decoded-whole>
//   stdout: one JSON line {"width","height"} (size of the upright original), then the TIFF
import { writeFileSync } from "node:fs";
import { buffer as readAll } from "node:stream/consumers";
import lib from "libheif-js/wasm-bundle.js";
import sharp from "sharp";

// If memory does run out, the kernel should pick this process rather than the database.
try {
  writeFileSync("/proc/self/oom_score_adj", "1000");
} catch {
  // not Linux
}
sharp.concurrency(1);
sharp.cache(false);

const maxEdge = Number(process.argv[2]);
const maxWholePixels = Number(process.argv[3]) * 1e6;

type Pixels = { data: Uint8Array; width: number; height: number }; // 8-bit RGB, no padding

// libheif constants: heif_colorspace_RGB, heif_chroma_interleaved_RGB, heif_channel_interleaved.
const RGB = 1;
const INTERLEAVED_RGB = 10;
const INTERLEAVED = 10;
const fourcc = (s: string) => Buffer.from(s, "latin1").readUInt32BE(0);

const ERR = lib._malloc(16); // struct heif_error { int code; int subcode; const char* message; }
const OUT = lib._malloc(8);
const i32 = (p: number) => lib.HEAP32[p >> 2];
const u32 = (p: number) => lib.HEAPU32[p >> 2];

function check(what: string) {
  if (i32(ERR) === 0) return;
  const start = u32(ERR + 8);
  let end = start;
  while (lib.HEAPU8[end]) end++;
  throw new Error(`${what}: ${Buffer.from(lib.HEAPU8.subarray(start, end)).toString()}`);
}

/** The RGB plane of a decoded heif_image, as a view into WebAssembly memory (valid until the next libheif call). */
function plane(image: number) {
  const width = lib._heif_image_get_width(image, INTERLEAVED);
  const height = lib._heif_image_get_height(image, INTERLEAVED);
  const at = lib._heif_image_get_plane_readonly(image, INTERLEAVED, OUT);
  const stride = i32(OUT);
  if (!at || width <= 0 || height <= 0 || stride < width * 3) throw new Error("unexpected pixel layout");
  return { width, height, stride, at };
}

/** Decodes the whole picture at once; libheif applies rotation, mirroring and cropping. Needs about 6 bytes per pixel. */
function decodeWhole(handle: number): Pixels {
  lib._heif_decode_image(ERR, handle, OUT, RGB, INTERLEAVED_RGB, 0);
  check("decode");
  const { width, height, stride, at } = plane(u32(OUT));
  const rowBytes = width * 3;
  const data = lib.HEAPU8.subarray(at, at + stride * height);
  if (stride !== rowBytes) {
    for (let y = 1; y < height; y++) data.copyWithin(y * rowBytes, y * stride, y * stride + rowBytes);
  }
  return { data: data.subarray(0, rowBytes * height), width, height };
}

/** Where a pixel of the stored picture ends up after one of the transformations a HEIC can ask for: [x, y, width, height]. */
type Move = (x: number, y: number, width: number, height: number) => [number, number, number, number];
const rotateCcw: Move = (x, y, w, h) => [y, w - 1 - x, h, w];
const flipVertically: Move = (x, y, w, h) => [x, h - 1 - y, w, h];
const flipHorizontally: Move = (x, y, w, h) => [w - 1 - x, y, w, h];

/**
 * Phone photos are stored as a grid of small independently coded tiles (512 px on iPhones). Decoding them one at a
 * time and averaging each into a picture `shrink` times smaller keeps memory flat however many megapixels the photo
 * has. Tiles are decoded as stored; the rotation and mirroring recorded in the file decide where each pixel is written.
 * Returns null when the file is not laid out that way, and the caller decodes it whole.
 */
function decodeTiles(ctx: number, handle: number, shrink: number): Pixels | null {
  const tiling = lib._malloc(96); // struct heif_image_tiling
  lib._heif_image_handle_get_image_tiling(ERR, handle, 0, tiling);
  if (i32(ERR) !== 0) return null;
  const [columns, rows, tileWidth, tileHeight, width, height] = [4, 8, 12, 16, 20, 24].map((o) => u32(tiling + o));
  if (columns * rows < 2 || columns * tileWidth < width || rows * tileHeight < height) return null;
  if (tileWidth % shrink || tileHeight % shrink) return null;

  const item = lib._heif_image_handle_get_item_id(handle);
  const count = lib._heif_item_get_transformation_properties(ctx, item, 0, 0);
  const list = lib._malloc(4 * Math.max(count, 1));
  lib._heif_item_get_transformation_properties(ctx, item, list, count);
  const moves: Move[] = [];
  for (let i = 0; i < count; i++) {
    const property = u32(list + 4 * i);
    const type = lib._heif_item_get_property_type(ctx, item, property) >>> 0;
    if (type === fourcc("irot")) {
      const quarterTurns = lib._heif_item_get_property_transform_rotation_ccw(ctx, item, property) / 90;
      if (![0, 1, 2, 3].includes(quarterTurns)) return null;
      for (let n = 0; n < quarterTurns; n++) moves.push(rotateCcw);
    } else if (type === fourcc("imir")) {
      const direction = lib._heif_item_get_property_transform_mirror(ctx, item, property);
      if (direction !== 0 && direction !== 1) return null;
      moves.push(direction === 0 ? flipVertically : flipHorizontally);
    } else {
      return null; // cropping: rare, and libheif handles it when decoding whole
    }
  }

  // The small picture as stored is smallWidth x smallHeight; its pixel (x, y) is written to origin + x * stepX + y * stepY.
  const smallWidth = Math.ceil(width / shrink);
  const smallHeight = Math.ceil(height / shrink);
  const move = (x: number, y: number) => moves.reduce<[number, number, number, number]>(([px, py, w, h], m) => m(px, py, w, h), [x, y, smallWidth, smallHeight]);
  const [, , outWidth, outHeight] = move(0, 0);
  const index = (x: number, y: number) => {
    const [px, py] = move(x, y);
    return py * outWidth + px;
  };
  const origin = index(0, 0);
  const stepX = index(1, 0) - origin;
  const stepY = index(0, 1) - origin;

  const bits = Math.log2(shrink);
  const data = new Uint8Array(outWidth * outHeight * 3);
  const sums = new Uint16Array(smallWidth * (tileHeight / shrink) * 3); // one row of tiles; shrink <= 16, so sums stay below 65536
  const options = lib._heif_decoding_options_alloc();
  lib.HEAPU8[options + 1] = 1; // ignore_transformations
  for (let ty = 0; ty < rows; ty++) {
    const y0 = ty * tileHeight;
    const yEnd = Math.min(tileHeight, height - y0); // edge tiles reach beyond the picture
    sums.fill(0);
    for (let tx = 0; tx < columns; tx++) {
      lib._heif_image_handle_decode_image_tile(ERR, handle, OUT, RGB, INTERLEAVED_RGB, options, tx, ty);
      check("decode");
      const image = u32(OUT);
      const tile = plane(image);
      if (tile.width !== tileWidth || tile.height !== tileHeight) throw new Error("unexpected tile size");
      const heap = lib.HEAPU8;
      const x0 = tx * tileWidth;
      const xEnd = Math.min(tileWidth, width - x0);
      for (let y = 0; y < yEnd; y++) {
        let from = tile.at + y * tile.stride;
        const row = (y >> bits) * smallWidth;
        for (let x = x0; x < x0 + xEnd; x++, from += 3) {
          const to = (row + (x >> bits)) * 3;
          sums[to] += heap[from];
          sums[to + 1] += heap[from + 1];
          sums[to + 2] += heap[from + 2];
        }
      }
      lib._heif_image_release(image);
    }
    for (let y = 0, from = 0; y < Math.ceil(yEnd / shrink); y++) {
      const smallY = (y0 >> bits) + y;
      const blockHeight = Math.min(shrink, height - smallY * shrink);
      for (let x = 0; x < smallWidth; x++, from += 3) {
        const samples = blockHeight * Math.min(shrink, width - x * shrink);
        const to = (origin + x * stepX + smallY * stepY) * 3;
        data[to] = (sums[from] + (samples >> 1)) / samples;
        data[to + 1] = (sums[from + 1] + (samples >> 1)) / samples;
        data[to + 2] = (sums[from + 2] + (samples >> 1)) / samples;
      }
    }
  }
  return { data, width: outWidth, height: outHeight };
}

/** Baseline uncompressed RGB TIFF; the only reason for a container is to carry the ICC profile to sharp. */
function tiff(rgb: Buffer, width: number, height: number, icc?: Buffer): Buffer {
  const SHORT = 3;
  const LONG = 4;
  const UNDEFINED = 7;
  const iccLength = icc?.length ?? 0;
  const bitsOffset = 8 + 2 + 12 * (icc ? 11 : 10) + 4;
  const iccOffset = bitsOffset + 6;
  const dataOffset = iccOffset + iccLength + (iccLength % 2);
  const entries: [tag: number, type: number, count: number, value: number][] = [
    [256, LONG, 1, width],
    [257, LONG, 1, height],
    [258, SHORT, 3, bitsOffset], // bits per sample
    [259, SHORT, 1, 1], // no compression
    [262, SHORT, 1, 2], // RGB
    [273, LONG, 1, dataOffset],
    [277, SHORT, 1, 3], // samples per pixel
    [278, LONG, 1, height], // one strip
    [279, LONG, 1, rgb.length],
    [284, SHORT, 1, 1], // interleaved
  ];
  if (icc) entries.push([34675, UNDEFINED, iccLength, iccOffset]);

  const head = Buffer.alloc(dataOffset);
  head.write("II*\0", 0, "latin1");
  head.writeUInt32LE(8, 4);
  head.writeUInt16LE(entries.length, 8);
  entries.forEach(([tag, type, count, value], i) => {
    const at = 10 + i * 12;
    head.writeUInt16LE(tag, at);
    head.writeUInt16LE(type, at + 2);
    head.writeUInt32LE(count, at + 4);
    if (type === SHORT && count === 1) head.writeUInt16LE(value, at + 8);
    else head.writeUInt32LE(value, at + 8);
  });
  for (let i = 0; i < 3; i++) head.writeUInt16LE(8, bitsOffset + i * 2);
  icc?.copy(head, iccOffset);
  return Buffer.concat([head, rgb]);
}

async function convert(input: Buffer) {
  // Phones record in Display P3. sharp can read the profile even though it cannot decode the pixels.
  const icc = await sharp(input)
    .metadata()
    .then((m) => m.icc)
    .catch(() => undefined);

  const file = lib._malloc(input.length);
  if (!file) throw new Error("out of memory");
  lib.HEAPU8.set(input, file);
  const ctx = lib._heif_context_alloc();
  lib._heif_context_read_from_memory_without_copy(ERR, ctx, file, input.length, 0);
  check("read");
  lib._heif_context_get_primary_image_handle(ERR, ctx, OUT);
  check("read");
  const handle = u32(OUT);

  // Size of the upright picture, i.e. after the rotation, mirroring and cropping stored in the file.
  const width = lib._heif_image_handle_get_width(handle);
  const height = lib._heif_image_handle_get_height(handle);
  if (!(width > 0 && height > 0)) throw new Error("image has no size");

  // Largest power of two that still leaves more pixels than the preview needs; sharp does the final, proper resize.
  let shrink = 1;
  while (shrink < 16 && Math.max(width, height) / (shrink * 2) >= maxEdge) shrink *= 2;
  let pixels: Pixels | null = null;
  if (shrink > 1) {
    try {
      pixels = decodeTiles(ctx, handle, shrink);
    } catch {
      // e.g. a damaged tile: decoding whole is more forgiving
    }
    if (pixels && (pixels.width !== Math.ceil(width / shrink) || pixels.height !== Math.ceil(height / shrink))) pixels = null;
  }
  if (!pixels) {
    if (width * height > maxWholePixels) throw new Error(`image too large to decode: ${width}x${height}`);
    pixels = decodeWhole(handle);
  }

  const small = await sharp(pixels.data, { raw: { width: pixels.width, height: pixels.height, channels: 3 } })
    .resize({ width: maxEdge, height: maxEdge, fit: "inside", withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });

  return { width, height, image: tiff(small.data, small.info.width, small.info.height, icc) };
}

try {
  const { width, height, image } = await convert(await readAll(process.stdin));
  process.stdout.write(`${JSON.stringify({ width, height })}\n`);
  process.stdout.write(image);
} catch (err) {
  process.stderr.write(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}
