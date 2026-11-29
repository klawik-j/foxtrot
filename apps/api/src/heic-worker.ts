// Child process started by lib/heic.ts: HEIC on stdin, a downscaled RGB TIFF on stdout.
//
// sharp's prebuilt libvips cannot decode HEVC, so the pixels come from libheif compiled to
// WebAssembly. A full-resolution decode needs about 6 bytes per pixel (150 MB for a 24 MP
// iPhone photo) and WebAssembly memory is never returned, which is why this runs in a
// process of its own instead of inside the API.
//
//   node heic-worker.js <max-edge> <max-megapixels>
//   stdout: one JSON line {"width","height"} (size of the upright original), then the TIFF
import { writeFileSync } from "node:fs";
import { buffer as readAll } from "node:stream/consumers";
import libheif from "libheif-js/wasm-bundle.js";
import sharp from "sharp";

// If memory runs out, the kernel should pick this process, not the API or the database.
try {
  writeFileSync("/proc/self/oom_score_adj", "1000");
} catch {
  // not Linux
}
sharp.concurrency(1);
sharp.cache(false);

const maxEdge = Number(process.argv[2]);
const maxPixels = Number(process.argv[3]) * 1e6;

/** Baseline uncompressed RGB TIFF; the only reason for a container is to carry the ICC profile to sharp. */
function tiff(rgb: Buffer, width: number, height: number, icc?: Buffer): Buffer {
  const entries: [tag: number, type: number, count: number, value: number][] = [];
  const iccLength = icc?.length ?? 0;
  const ifdSize = 2 + 12 * (icc ? 11 : 10) + 4;
  const bitsOffset = 8 + ifdSize;
  const iccOffset = bitsOffset + 6;
  const dataOffset = iccOffset + iccLength + (iccLength % 2);
  const SHORT = 3;
  const LONG = 4;
  const UNDEFINED = 7;
  entries.push([256, LONG, 1, width]);
  entries.push([257, LONG, 1, height]);
  entries.push([258, SHORT, 3, bitsOffset]);
  entries.push([259, SHORT, 1, 1]); // no compression
  entries.push([262, SHORT, 1, 2]); // RGB
  entries.push([273, LONG, 1, dataOffset]);
  entries.push([277, SHORT, 1, 3]);
  entries.push([278, LONG, 1, height]);
  entries.push([279, LONG, 1, rgb.length]);
  entries.push([284, SHORT, 1, 1]); // interleaved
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
  const ctx = libheif.heif_context_alloc();
  const read = libheif.heif_context_read_from_memory(ctx, input);
  if (read.code.value !== 0) throw new Error(read.message);
  const handle = libheif.heif_js_context_get_primary_image_handle(ctx);
  if ("code" in handle) throw new Error(handle.message);

  // Sizes are those of the upright image: libheif applies the rotation, mirroring and crop stored in the file.
  const width = libheif.heif_image_handle_get_width(handle);
  const height = libheif.heif_image_handle_get_height(handle);
  if (!(width > 0 && height > 0)) throw new Error("image has no size");
  if (width * height > maxPixels) throw new Error(`image too large to decode: ${width}x${height}`);

  const decoded = libheif.heif_js_decode_image2(handle, libheif.heif_colorspace.heif_colorspace_RGB, libheif.heif_chroma.heif_chroma_interleaved_RGB);
  if ("code" in decoded) throw new Error(decoded.message);
  const plane = decoded.channels[0];
  if (!plane || plane.width !== width || plane.height !== height || plane.bits_per_pixel !== 8) throw new Error("unexpected pixel layout");

  // The plane is a view into WebAssembly memory. Rows may be padded; pack them in place rather than copying.
  const rowBytes = width * 3;
  const pixels = plane.data;
  if (plane.stride !== rowBytes) {
    for (let y = 1; y < height; y++) pixels.copyWithin(y * rowBytes, y * plane.stride, y * plane.stride + rowBytes);
  }

  const small = await sharp(pixels.subarray(0, rowBytes * height), { raw: { width, height, channels: 3 } })
    .resize({ width: maxEdge, height: maxEdge, fit: "inside", withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Phones record in Display P3. sharp can read the profile even though it cannot decode the pixels.
  const icc = await sharp(input)
    .metadata()
    .then((m) => m.icc)
    .catch(() => undefined);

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
