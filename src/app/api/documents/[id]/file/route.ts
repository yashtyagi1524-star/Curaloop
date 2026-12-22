import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getContext, can } from "@/lib/permissions";
import { readFile } from "@/lib/storage";
import { audit } from "@/lib/events";

// Authenticated, permission-checked file access. No public URLs exist.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can.viewRecords(ctx.access)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  // Scope by patientId → prevents IDOR across users.
  const doc = await db.medicalDocument.findFirst({ where: { id, userId: ctx.patientId } });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let buf: Buffer;
  try {
    buf = await readFile(doc.fileKey);
  } catch {
    return NextResponse.json({ error: "File missing from storage" }, { status: 404 });
  }
  const download = new URL(req.url).searchParams.get("download") === "1";
  await audit(ctx.user.id, ctx.patientId, download ? "DOCUMENT_DOWNLOADED" : "DOCUMENT_VIEWED", doc.id);
  const safeName = doc.fileName.replace(/[^\w.\- ]/g, "_");
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
