/**
 * Exercises real server actions over HTTP (as the browser does):
 * register → onboarding, login (good/bad password), upload (valid PDF + spoofed file),
 * medication logging, appointment validation, AI explanation (graceful failure without key).
 * Usage: npx tsx scripts/actions-smoke.ts  (server must be running on :3000)
 */
import { readFileSync, readdirSync } from "fs";
import { PrismaClient } from "@prisma/client";

const BASE = "http://localhost:3000";
const db = new PrismaClient();
const manifest = JSON.parse(readFileSync(".next/server/server-reference-manifest.json", "utf8")).node as Record<
  string,
  { exportedName?: string; filename?: string }
>;
function actionId(name: string) {
  const e = Object.entries(manifest).find(([, v]) => v.exportedName === name);
  if (!e) throw new Error("action not found: " + name);
  return e[0];
}
let failed = 0;
const check = (n: string, ok: boolean, extra = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${n}${extra ? " — " + extra : ""}`);
  if (!ok) failed++;
};

/** Call a server action with positional args; FormData args are encoded like React's encodeReply. */
async function call(name: string, args: (string | boolean | Record<string, string | Blob>)[], cookie = "") {
  const body = new FormData();
  const refs: string[] = [];
  args.forEach((a, i) => {
    if (typeof a !== "object") refs.push(JSON.stringify(a));
    else {
      const id = i + 1;
      refs.push(`"$K${id}"`);
      for (const [k, v] of Object.entries(a)) body.append(`_${id}_${k}`, v);
    }
  });
  body.append("0", `[${refs.join(",")}]`);
  const res = await fetch(BASE + (cookie ? "/settings" : "/login"), {
    method: "POST",
    headers: { "Next-Action": actionId(name), Accept: "text/x-component", cookie },
    body,
    redirect: "manual",
  });
  const text = await res.text();
  const setCookie = res.headers.getSetCookie().join("; ");
  // RSC payload: result is on the line starting with "1:"
  const line = text.split("\n").find((l) => l.startsWith("1:"));
  let result: { ok?: boolean; error?: string; redirectTo?: string; message?: string } = {};
  try {
    result = JSON.parse(line!.slice(2));
  } catch {
    result = { error: text.slice(0, 200) };
  }
  return { result, setCookie };
}
const sess = (sc: string) => (sc.match(/cl_session=[^;]+/) ?? [""])[0];

async function main() {
  const email = `smoke.${Date.now()}@curaloop.test`;
  await db.user.deleteMany({ where: { email: { startsWith: "smoke." } } });

  const weak = await call("registerAction", [{ name: "Smoke Test", email, password: "short", role: "PATIENT" }]);
  check("register rejects weak password", weak.result.ok === false, weak.result.error);

  const reg = await call("registerAction", [{ name: "Smoke Test", email, password: "Passw0rd!", role: "PATIENT" }]);
  check("register succeeds → onboarding", reg.result.ok === true && reg.result.redirectTo === "/onboarding");
  const cookie = sess(reg.setCookie);
  check("session cookie is HttpOnly", /HttpOnly/i.test(reg.setCookie));
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  check("password is hashed (bcrypt)", user.passwordHash.startsWith("$2"));

  const dup = await call("registerAction", [{ name: "Smoke Test", email, password: "Passw0rd!", role: "PATIENT" }]);
  check("duplicate email rejected", dup.result.ok === false);

  const onb = await call("onboardingAction", [{ name: "Smoke Test", dateOfBirth: "1970-05-01", conditions: "Diabetes, Hypertension", allergies: "", gender: "", bloodGroup: "", emergencyName: "", emergencyPhone: "", emergencyRelation: "" }], cookie);
  check("onboarding saves profile", onb.result.ok === true);
  check("conditions created", (await db.condition.count({ where: { userId: user.id } })) === 2);

  const bad = await call("loginAction", [{ email, password: "wrong-pass1" }]);
  check("login rejects wrong password", bad.result.ok === false);
  const good = await call("loginAction", [{ email, password: "Passw0rd!" }]);
  check("login succeeds → dashboard", good.result.ok === true && good.result.redirectTo === "/dashboard");

  // Upload valid PDF
  const pdfFile = readdirSync("storage").flatMap((d) => readdirSync(`storage/${d}`).map((f) => `storage/${d}/${f}`)).find((f) => f.endsWith(".pdf"))!;
  const pdf = new Blob([readFileSync(pdfFile)], { type: "application/pdf" });
  const up = await call("uploadDocument", [{ title: "Smoke Lab Report", category: "LAB_REPORT", facility: "Test Lab", documentDate: "2026-01-10", file: new File([pdf], "report.pdf", { type: "application/pdf" }) }], cookie);
  check("upload valid PDF", up.result.ok === true, up.result.error);
  const doc = await db.medicalDocument.findFirst({ where: { userId: user.id } });
  check("PDF text extracted on upload", (doc?.extractedText?.length ?? 0) > 100);
  check("timeline event created for upload", (await db.timelineEvent.count({ where: { userId: user.id, documentId: doc?.id } })) === 1);

  // Spoofed file (text pretending to be PDF)
  const fake = new File([new Blob(["<script>alert(1)</script>"])], "evil.pdf", { type: "application/pdf" });
  const spoof = await call("uploadDocument", [{ title: "Evil", category: "OTHER", documentDate: "2026-01-10", file: fake }], cookie);
  check("spoofed file rejected by magic-byte check", spoof.result.ok === false, spoof.result.error);

  // AI explanation without key → honest failure, nothing saved
  const ai = await call("generateExplanation", [doc!.id], cookie);
  if (process.env.OPENAI_API_KEY || readFileSync(".env", "utf8").match(/OPENAI_API_KEY="sk-/)) {
    check("AI explanation generated", ai.result.ok === true, ai.result.error);
  } else {
    check("AI unavailable → clear error, no fake explanation", ai.result.ok === false && (await db.aIExplanation.count({ where: { documentId: doc!.id } })) === 0, ai.result.error);
  }

  // Medication + log
  const med = await call("createMedication", [{ name: "TestMed", dosage: "1 tablet", morning: "on", startDate: "2026-01-01", endDate: "", doctor: "", active: "on" }], cookie);
  check("create medication", med.result.ok === true, med.result.error);
  const noSlot = await call("createMedication", [{ name: "X", dosage: "1", startDate: "2026-01-01", endDate: "" }], cookie);
  check("medication requires a time slot", noSlot.result.ok === false);
  const m = await db.medication.findFirstOrThrow({ where: { userId: user.id } });
  const log = await call("logMedication", [m.id, "MORNING", "TAKEN"], cookie);
  check("log dose as taken", log.result.ok === true);

  // Appointment validation
  const pastAppt = await call("createAppointment", [{ doctor: "Dr Test", dateTime: "2020-01-01T10:00", purpose: "Checkup" }], cookie);
  check("past scheduled appointment rejected", pastAppt.result.ok === false);
  const okAppt = await call("createAppointment", [{ doctor: "Dr Test", dateTime: "2030-01-01T10:00", purpose: "Checkup" }], cookie);
  check("future appointment created", okAppt.result.ok === true, okAppt.result.error);

  // IDOR: this user cannot delete Ramesh's document
  const rameshDoc = await db.medicalDocument.findFirstOrThrow({ where: { user: { email: "ramesh.demo@curaloop.test" } } });
  const idor = await call("deleteDocument", [rameshDoc.id], cookie);
  check("cannot delete another patient's document", idor.result.ok === false && !!(await db.medicalDocument.findUnique({ where: { id: rameshDoc.id } })));

  // Invite caregiver flow
  const inv = await call("inviteCaregiver", [{ email: "priya.demo@curaloop.test", permission: "VIEW_RECORDS", relation: "Friend" }], cookie);
  check("invite caregiver", inv.result.ok === true, inv.result.error);
  const priyaLogin = await call("loginAction", [{ email: "priya.demo@curaloop.test", password: "Demo@1234" }]);
  const priyaCookie = sess(priyaLogin.setCookie);
  const invitation = await db.careCircleInvitation.findFirstOrThrow({ where: { patientId: user.id } });
  const accept = await call("respondInvitation", [invitation.id, true], priyaCookie);
  // boolean arg: encodeReply sends JSON true — emulate by raw call below if needed
  check("caregiver accepts invitation", accept.result.ok === true || (await db.careCircleMember.count({ where: { patientId: user.id } })) === 1, accept.result.error);

  // cleanup
  await db.user.delete({ where: { id: user.id } });
  console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll action checks passed");
  process.exit(failed ? 1 : 0);
}
main().finally(() => db.$disconnect());
