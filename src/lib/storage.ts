import "server-only";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { db } from "./db";

// Private file storage. Files are never public: they are only served through an
// authenticated, permission-checked route (/api/documents/[id]/file).
//
// STORAGE_DRIVER="local" (default): files on disk in STORAGE_DIR (outside /public).
// STORAGE_DRIVER="db": file bytes in the StoredFile table — for serverless hosts
//   such as Vercel, which have no persistent disk.
const DRIVER = process.env.STORAGE_DRIVER === "db" ? "db" : "local";
const ROOT = path.resolve(process.cwd(), process.env.STORAGE_DIR || "./storage");

function resolveKey(key: string) {
  const p = path.resolve(ROOT, key);
  if (!p.startsWith(ROOT + path.sep)) throw new Error("Invalid storage key");
  return p;
}

export async function saveFile(userId: string, buf: Buffer, ext: string) {
  const key = `${userId}/${crypto.randomUUID()}.${ext}`;
  if (DRIVER === "db") {
    await db.storedFile.create({ data: { key, data: new Uint8Array(buf) } });
    return key;
  }
  const p = resolveKey(key);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, buf);
  return key;
}

export async function readFile(key: string): Promise<Buffer> {
  if (DRIVER === "db") {
    const f = await db.storedFile.findUnique({ where: { key } });
    if (!f) throw new Error("File not found");
    return Buffer.from(f.data);
  }
  return fs.readFile(resolveKey(key));
}

export async function deleteFile(key: string) {
  if (DRIVER === "db") {
    await db.storedFile.deleteMany({ where: { key } });
    return;
  }
  await fs.rm(resolveKey(key), { force: true });
}

/** Verify file signature (magic bytes) — don't trust client MIME type. */
export function sniffMime(buf: Buffer): "application/pdf" | "image/png" | "image/jpeg" | null {
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (buf[0] === 0x89 && buf.subarray(1, 4).toString("latin1") === "PNG") return "image/png";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  return null;
}
