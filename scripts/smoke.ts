/**
 * End-to-end smoke test against a running server (npm run start).
 * Verifies pages render per role, protected routes redirect, and that
 * file access is permission-checked (no cross-user / IDOR access).
 * Usage: npx tsx scripts/smoke.ts [baseUrl]
 */
import { PrismaClient } from "@prisma/client";
import { SignJWT } from "jose";
import { readFileSync } from "fs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const env = Object.fromEntries(
  readFileSync(".env", "utf8")
    .split("\n")
    .map((l) => l.match(/^(\w+)="?(.*?)"?$/))
    .filter(Boolean)
    .map((m) => [m![1], m![2]]),
);
const db = new PrismaClient();
let failed = 0;

async function token(userId: string) {
  return new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(userId).setIssuedAt().setExpirationTime("1h")
    .sign(new TextEncoder().encode(env.AUTH_SECRET));
}
async function get(path: string, userId?: string) {
  const headers: Record<string, string> = {};
  if (userId) headers.cookie = `cl_session=${await token(userId)}`;
  return fetch(BASE + path, { headers, redirect: "manual" });
}
function check(name: string, ok: boolean, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? " — " + extra : ""}`);
  if (!ok) failed++;
}

async function main() {
  const ramesh = await db.user.findUniqueOrThrow({ where: { email: "ramesh.demo@curaloop.test" } });
  const priya = await db.user.findUniqueOrThrow({ where: { email: "priya.demo@curaloop.test" } });
  const arjun = await db.user.findUniqueOrThrow({ where: { email: "arjun.demo@curaloop.test" } });
  const doc = await db.medicalDocument.findFirstOrThrow({ where: { userId: ramesh.id } });

  // Public
  check("landing renders", (await (await get("/")).text()).includes("Your Health Story"));
  const r = await get("/dashboard");
  check("protected route redirects anonymous", r.status === 307 && r.headers.get("location")!.includes("/login"));

  // Patient pages
  for (const p of ["/dashboard", "/records", `/records/${doc.id}`, "/timeline", "/medications", "/appointments", "/guidance", "/care-circle", "/notifications", "/settings"]) {
    const res = await get(p, ramesh.id);
    const html = await res.text();
    check(`patient ${p}`, res.status === 200 && !html.includes("Application error"), String(res.status));
  }
  const dash = await (await get("/dashboard", ramesh.id)).text();
  check("dashboard shows DB data (Metformin, Dr. A. Sharma)", dash.includes("Metformin") && dash.includes("Sharma"));

  // File access
  const f = await get(`/api/documents/${doc.id}/file`, ramesh.id);
  check("owner can open file", f.status === 200 && f.headers.get("content-type") === "application/pdf");
  check("anonymous cannot open file", (await get(`/api/documents/${doc.id}/file`)).status === 401);
  check("full-access caregiver can open file", (await get(`/api/documents/${doc.id}/file`, priya.id)).status === 200);
  check("reminders-only caregiver blocked from file", (await get(`/api/documents/${doc.id}/file`, arjun.id)).status === 403);

  // Cross-user isolation: a fresh patient can't read Ramesh's document
  const stranger = await db.user.upsert({
    where: { email: "stranger.smoke@curaloop.test" },
    create: { email: "stranger.smoke@curaloop.test", name: "Smoke Stranger", passwordHash: "x", role: "PATIENT", onboarded: true },
    update: {},
  });
  check("other patient gets 404 on file (IDOR)", (await get(`/api/documents/${doc.id}/file`, stranger.id)).status === 404);
  const sp = await (await get(`/records/${doc.id}`, stranger.id)).text();
  check("other patient cannot view record page", !sp.includes("HbA1c & Fasting Glucose (Demo)"));
  const sd = await (await get("/dashboard", stranger.id)).text();
  check("other patient's dashboard has no Ramesh data", !sd.includes("Metformin"));
  await db.user.delete({ where: { id: stranger.id } });

  // Caregiver views
  const arjunRecords = await (await get("/records", arjun.id)).text();
  check("reminders-only caregiver sees no-access on records", arjunRecords.includes("have access to this section"));
  const arjunMeds = await (await get("/medications", arjun.id)).text();
  check("reminders-only caregiver sees medications", arjunMeds.includes("Metformin"));
  const priyaDash = await (await get("/dashboard", priya.id)).text();
  check("caregiver dashboard shows patient context", priyaDash.includes("Ramesh Kumar"));

  // Revocation is immediate
  const m = await db.careCircleMember.findFirstOrThrow({ where: { caregiverId: arjun.id } });
  await db.careCircleMember.delete({ where: { id: m.id } });
  const after = await get("/medications", arjun.id);
  check("revoked caregiver loses access immediately", after.status === 307 || !(await after.text()).includes("Metformin"));
  await db.careCircleMember.create({ data: { patientId: m.patientId, caregiverId: m.caregiverId, permission: m.permission, relation: m.relation } });

  console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll smoke checks passed");
  process.exit(failed ? 1 : 0);
}
main().finally(() => db.$disconnect());
