import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

// HEIF brands whose pictures are HEVC-coded (what iPhones record). AVIF shares the container but sharp decodes it.
const HEVC_BRANDS = new Set(["heic", "heix", "heim", "heis", "hevc", "hevx", "hevm", "hevs"]);

export function isHeic(file: Buffer): boolean {
  if (file.length < 16 || file.toString("latin1", 4, 8) !== "ftyp") return false;
  const end = Math.min(file.readUInt32BE(0), file.length, 256);
  if (HEVC_BRANDS.has(file.toString("latin1", 8, 12))) return true;
  for (let at = 16; at + 4 <= end; at += 4) if (HEVC_BRANDS.has(file.toString("latin1", at, at + 4))) return true;
  return false;
}

// Bundled, the worker sits next to index.js in dist/; under tsx it is the TypeScript source.
const WORKER = fileURLToPath(new URL(import.meta.url.endsWith(".ts") ? "../heic-worker.ts" : "./heic-worker.js", import.meta.url));
// Photos stored as a grid of tiles (all phone cameras) are decoded in flat memory at any size. Anything else is
// decoded whole at about 6 bytes per pixel, which the production instance can take up to roughly this size.
const MAX_WHOLE_MEGAPIXELS = 25;
// CloudFront gives up on the origin after 60 s.
const TIMEOUT_MS = 45_000;

export type DecodedHeic = {
  /** Upright RGB image (TIFF, with the ICC profile of the original), at most `maxEdge` pixels on the long edge. */
  image: Buffer;
  /** Size of the upright original. */
  width: number;
  height: number;
};

function run(file: Buffer, maxEdge: number): Promise<DecodedHeic> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [...process.execArgv, WORKER, String(maxEdge), String(MAX_WHOLE_MEGAPIXELS)], { stdio: ["pipe", "pipe", "pipe"] });
    const out: Buffer[] = [];
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, TIMEOUT_MS);
    child.stdout.on("data", (chunk: Buffer) => out.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < 2000) stderr += chunk.toString();
    });
    child.stdin.on("error", () => undefined); // the worker may exit before it has read everything
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      if (code !== 0) {
        const why = timedOut ? `timed out after ${TIMEOUT_MS / 1000} s` : stderr.trim() || (signal ? `killed by ${signal}` : `exit code ${code}`);
        return reject(new Error(`HEIC decoding failed: ${why}`));
      }
      const data = Buffer.concat(out);
      const split = data.indexOf(0x0a);
      try {
        const { width, height } = JSON.parse(data.toString("utf8", 0, split)) as { width: number; height: number };
        resolve({ image: data.subarray(split + 1), width, height });
      } catch {
        reject(new Error("HEIC decoding failed: unreadable worker output"));
      }
    });
    child.stdin.end(file);
  });
}

let queue: Promise<unknown> = Promise.resolve();

/** Decodes an HEVC-coded HEIC in a separate process, one file at a time (the production instance has 512 MiB RAM). */
export function decodeHeic(file: Buffer, maxEdge: number): Promise<DecodedHeic> {
  const job = queue.then(() => run(file, maxEdge));
  queue = job.catch(() => undefined);
  return job;
}
