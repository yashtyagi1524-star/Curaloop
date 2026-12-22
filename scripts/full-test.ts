/**
 * Extended end-to-end coverage (complements smoke.ts and actions-smoke.ts):
 * edit/delete flows, profile & conditions, notifications, Care Circle management,
 * caregiver write restrictions, image upload, redirects, logout, headers.
 * Usage: npx tsx scripts/full-test.ts   (server running on :3000, demo data seeded)
 */
import { readFileSync } from "fs";
import { PrismaClient } from "@prisma/client";
import { SignJWT } from "jose";

const BASE = "http://localhost:3000";
const db = new PrismaClient();
const env = Object.fromEntries(
  readFileSync(".env", "utf8").split("\n").map((l) => l.match(/^(\w+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m![1], m![2]]),
);
const manifest = JSON.parse(readFileSync(".next/server/server-reference-manifest.json", "utf8")).node as Record<string, { exportedName?: string }>;
const actionId = (n: string) => Object.entries(manifest).find(([, v]) => v.exportedName === n)![0];

const results: { area: string; name: string; ok: boolean; extra: string }[] = [];
let area = "";
const check = (name: string, ok: boolean, extra = "") => {
  results.push({ area, name, ok, extra });
  console.log(`${ok ? "PASS" : "FAIL"}  [${area}] ${name}${extra && !ok ? " — " + extra : ""}`);
};

const cookieFor = async (id: string) =>
  "cl_session=" + (await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(id).setIssuedAt().setExpirationTime("1h").sign(new TextEncoder().encode(env.AUTH_SECRET)));

type R = { ok?: boolean; error?: string; redirectTo?: string; message?: string };
async function call(name: string, args: (string | boolean | Record<string, string | Blob>)[], cookie = "", page = "/settings"): Promise<{ r: R; setCookie: string[]; status: number }> {
  const body = new FormData();
  const refs: string[] = [];
  args.forEach((a, i) => {
    if (typeof a !== "object") refs.push(JSON.stringify(a));
    else {
      refs.push(`"$K${i + 1}"`);
      for (const [k, v] of Object.entries(a)) body.append(`_${i + 1}_${k}`, v);
    }
  });
  body.append("0", `[${refs.join(",")}]`);
  const res = await fetch(BASE + (cookie ? page : "/login"), { method: "POST", headers: { "Next-Action": actionId(name), Accept: "text/x-component", cookie }, body, redirect: "manual" });
  const text = await res.text();
  const line = text.split("\n").find((l) => l.startsWith("1:"));
  let r: R = {};
  try { r = JSON.parse(line!.slice(2)); } catch { r = { error: `status ${res.status}` }; }
  return { r, setCookie: res.headers.getSetCookie(), status: res.status };
}
const redirected = (p: { status: number; loc: string; html: string }, to: string) =>
  (p.status === 307 && p.loc.includes(to)) || p.html.includes(`url=${to}"`);
const page = async (p: string, cookie = "") => {
  const res = await fetch(BASE + p, { headers: { cookie }, redirect: "manual" });
  return { status: res.status, loc: res.headers.get("location") ?? "", html: await res.text(), headers: res.headers };
};

// 1x1 PNG
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

async function main() {
  const ramesh = await db.user.findUniqueOrThrow({ where: { email: "ramesh.demo@curaloop.test" } });
  const priya = await db.user.findUniqueOrThrow({ where: { email: "priya.demo@curaloop.test" } });
  const arjun = await db.user.findUniqueOrThrow({ where: { email: "arjun.demo@curaloop.test" } });
  const R = await cookieFor(ramesh.id), P = await cookieFor(priya.id), A = await cookieFor(arjun.id);

  // ── Landing & public ──
  area = "Landing";
  const home = await page("/");
  for (const s of ["Your Health Story", "All in One Place.", "Get Started", "Explore Features", 'id="features"', 'id="how"', 'id="security"', "does not provide medical diagnosis"])
    check(`contains "${s}"`, home.html.includes(s));
  check("security headers set", home.headers.get("x-frame-options") === "SAMEORIGIN" && home.headers.get("x-content-type-options") === "nosniff");
  check("login page renders", (await page("/login")).html.includes("Welcome back"));
  check("register page renders", (await page("/register")).html.includes("Create your account"));
  const loggedInLogin = await page("/login", R);
  check("logged-in user visiting /login → dashboard", loggedInLogin.status === 307 && loggedInLogin.loc.includes("/dashboard"));
  check("tampered session cookie rejected", (await page("/dashboard", R.slice(0, -4) + "abcd")).status === 307);

  // ── Auth / onboarding ──
  area = "Auth";
  const email = `full.${Date.now()}@curaloop.test`;
  const reg = await call("registerAction", [{ name: "Full Test", email, password: "Passw0rd!", role: "PATIENT" }]);
  const newC = (reg.setCookie.find((c) => c.startsWith("cl_session")) ?? "").split(";")[0]!;
  check("register patient", reg.r.ok === true);
  const before = await page("/dashboard", newC);
  check("un-onboarded patient redirected to onboarding", redirected(before, "/onboarding"));
  const futureDob = await call("onboardingAction", [{ name: "Full Test", dateOfBirth: "2999-01-01" }], newC);
  check("onboarding rejects future DOB", futureDob.r.ok === false);
  const regCg = await call("registerAction", [{ name: "CG Test", email: `cg.${email}`, password: "Passw0rd!", role: "CAREGIVER" }]);
  check("register caregiver → care-circle", regCg.r.ok === true && regCg.r.redirectTo === "/care-circle");
  const cgC = (regCg.setCookie.find((c) => c.startsWith("cl_session")) ?? "").split(";")[0]!;
  const cgDash = await page("/dashboard", cgC);
  check("caregiver with no patients → care-circle", redirected(cgDash, "/care-circle"));
  check("caregiver empty state shown", (await page("/care-circle", cgC)).html.includes("No one has shared access yet"));
  const out = await fetch(BASE + "/settings", { method: "POST", headers: { "Next-Action": actionId("logoutAction"), Accept: "text/x-component", cookie: newC }, body: (() => { const f = new FormData(); f.append("0", "[]"); return f; })(), redirect: "manual" });
  check("logout clears session cookie", out.headers.getSetCookie().some((c) => c.startsWith("cl_session=;") || /cl_session=.*(Max-Age=0|Expires=Thu, 01 Jan 1970)/.test(c)));

  // ── Profile & conditions ──
  area = "Profile";
  const up = await call("updateProfile", [{ name: "Ramesh Kumar", dateOfBirth: "1968-03-14", gender: "Male", bloodGroup: "B+", allergies: "Sulfa drugs (demo)", emergencyName: "Priya Kumar", emergencyPhone: "+91 90000 00000", emergencyRelation: "Daughter" }], R);
  check("update profile", up.r.ok === true, up.r.error);
  const cond = await call("addCondition", [{ name: "Test Condition", notes: "" }], R);
  check("add condition", cond.r.ok === true);
  const c = await db.condition.findFirstOrThrow({ where: { userId: ramesh.id, name: "Test Condition" } });
  check("settings lists condition", (await page("/settings", R)).html.includes("Test Condition"));
  check("delete condition", (await call("deleteCondition", [c.id], R)).r.ok === true);

  // ── Records ──
  area = "Records";
  const img = await call("uploadDocument", [{ title: "Test Image Report", category: "IMAGING", facility: "", documentDate: "2026-02-01", file: new File([PNG], "scan.png", { type: "image/png" }) }], R);
  check("upload PNG image", img.r.ok === true && !!img.r.redirectTo, img.r.error);
  const imgDoc = await db.medicalDocument.findFirstOrThrow({ where: { userId: ramesh.id, title: "Test Image Report" } });
  const big = await call("uploadDocument", [{ title: "Too big", category: "OTHER", documentDate: "2026-02-01", file: new File([Buffer.alloc(10 * 1024 * 1024 + 10, 0x25)], "big.pdf") }], R);
  check("reject file > 10 MB", big.r.ok === false, big.r.error);
  const fut = await call("uploadDocument", [{ title: "Future", category: "OTHER", documentDate: "2999-01-01", file: new File([PNG], "a.png") }], R);
  check("reject future document date", fut.r.ok === false);
  const search = await page("/records?q=Lipid", R);
  check("search by title", search.html.includes("Lipid Profile") && !search.html.includes("HbA1c &amp; Fasting"));
  const cat = await page("/records?category=PRESCRIPTION", R);
  check("filter by category", cat.html.includes("Prescription - Diabetes") && !cat.html.includes("Lipid Profile (Demo)"));
  const none = await page("/records?q=zzzznotfound", R);
  check("empty search state", none.html.includes("No documents match"));
  const dl = await fetch(`${BASE}/api/documents/${imgDoc.id}/file?download=1`, { headers: { cookie: R } });
  check("download sends attachment + no-store", (dl.headers.get("content-disposition") ?? "").startsWith("attachment") && dl.headers.get("cache-control")?.includes("no-store") === true);
  check("record detail shows disclaimer & generate button", (await page(`/records/${imgDoc.id}`, R)).html.includes("Generate explanation"));
  check("caregiver (full) open is audited", (await page(`/records/${imgDoc.id}`, P)).status === 200 && (await db.auditLog.count({ where: { actorId: priya.id, action: "DOCUMENT_OPENED" } })) > 0);
  check("delete document", (await call("deleteDocument", [imgDoc.id], R)).r.ok === true && !(await db.medicalDocument.findUnique({ where: { id: imgDoc.id } })));
  check("deleted doc's timeline event removed", (await db.timelineEvent.count({ where: { documentId: imgDoc.id } })) === 0);

  // ── Timeline ──
  area = "Timeline";
  const tl = await page("/timeline", R);
  check("lists lab tests, prescriptions, appointments, meds", ["Lab Test", "Prescription", "Appointment", "Medication"].every((s) => tl.html.includes(s)));
  check("filter by type", !(await page("/timeline?type=APPOINTMENT", R)).html.includes("Started Metformin"));
  check("filter by year", (await page(`/timeline?year=${new Date().getFullYear() - 5}`, R)).html.includes("No events match"));
  check("search", (await page("/timeline?q=Metformin", R)).html.includes("Started Metformin"));

  // ── Medications ──
  area = "Medications";
  await call("createMedication", [{ name: "EditMe", dosage: "1 tab", evening: "on", startDate: "2026-01-01", endDate: "", doctor: "", active: "on" }], R);
  const em = await db.medication.findFirstOrThrow({ where: { userId: ramesh.id, name: "EditMe" } });
  const badEnd = await call("updateMedication", [em.id, { name: "EditMe", dosage: "1 tab", evening: "on", startDate: "2026-05-01", endDate: "2026-01-01" }], R);
  check("reject end date before start", badEnd.r.ok === false);
  const upd = await call("updateMedication", [em.id, { name: "EditMe2", dosage: "2 tab", morning: "on", startDate: "2026-01-01", endDate: "", doctor: "Dr X" }], R);
  check("edit medication (and mark inactive)", upd.r.ok === true && (await db.medication.findUniqueOrThrow({ where: { id: em.id } })).active === false);
  const skip = await call("logMedication", [(await db.medication.findFirstOrThrow({ where: { userId: ramesh.id, name: "Metformin" } })).id, "EVENING", "SKIPPED"], R);
  check("mark dose skipped", skip.r.ok === true);
  check("history shows skipped", (await page("/medications", R)).html.includes("Skipped"));
  check("delete medication", (await call("deleteMedication", [em.id], R)).r.ok === true);

  // ── Appointments ──
  area = "Appointments";
  await call("createAppointment", [{ doctor: "Dr Edit", dateTime: "2031-03-01T09:00", purpose: "Edit test", hospital: "", notes: "" }], R);
  const ap = await db.appointment.findFirstOrThrow({ where: { userId: ramesh.id, doctor: "Dr Edit" } });
  check("notification created for appointment", (await db.notification.count({ where: { userId: ramesh.id, title: { contains: "Dr Edit" } } })) > 0);
  check("full-access caregiver notified", (await db.notification.count({ where: { userId: priya.id, title: { contains: "Dr Edit" } } })) > 0);
  const ua = await call("updateAppointment", [ap.id, { doctor: "Dr Edited", dateTime: "2031-03-02T09:00", purpose: "Edited", hospital: "H", notes: "N", status: "SCHEDULED" }], R);
  check("edit appointment (timeline synced)", ua.r.ok === true && (await db.timelineEvent.findFirstOrThrow({ where: { sourceId: ap.id } })).title.includes("Dr Edited"));
  check("mark completed", (await call("setAppointmentStatus", [ap.id, "COMPLETED"], R)).r.ok === true);
  check("completed shows in past list", (await page("/appointments", R)).html.includes("Completed"));
  check("delete appointment", (await call("deleteAppointment", [ap.id], R)).r.ok === true);

  // ── Guidance ──
  area = "Guidance";
  const g = await page("/guidance", R);
  check("3 topics + Educational Content label", ["Diabetes", "Hypertension", "Thyroid conditions", "Educational Content"].every((s) => g.html.includes(s)));
  check("highlights documented conditions", g.html.includes("Matches a documented condition"));

  // ── Caregiver restrictions ──
  area = "Caregiver permissions";
  const anyDoc = await db.medicalDocument.findFirstOrThrow({ where: { userId: ramesh.id } });
  check("reminders-only cannot upload", (await call("uploadDocument", [{ title: "x", category: "OTHER", documentDate: "2026-01-01", file: new File([PNG], "a.png") }], A)).r.ok === false);
  check("reminders-only cannot delete doc", (await call("deleteDocument", [anyDoc.id], A)).r.ok === false);
  check("reminders-only cannot add medication", (await call("createMedication", [{ name: "x", dosage: "1", morning: "on", startDate: "2026-01-01", endDate: "" }], A)).r.ok === false);
  const metId = (await db.medication.findFirstOrThrow({ where: { userId: ramesh.id, name: "Metformin" } })).id;
  check("reminders-only CAN tick checklist", (await call("logMedication", [metId, "MORNING", "TAKEN"], A)).r.ok === true);
  check("full-access caregiver can add appointment", (await call("createAppointment", [{ doctor: "Dr Priya Added", dateTime: "2031-04-01T09:00", purpose: "By caregiver" }], P)).r.ok === true);
  await db.appointment.deleteMany({ where: { doctor: "Dr Priya Added" } });
  check("caregiver cannot invite others", (await call("inviteCaregiver", [{ email: "x@y.z", permission: "FULL_ACCESS" }], P)).r.ok === false);
  check("caregiver cannot change permissions", (await call("updateMemberPermission", [(await db.careCircleMember.findFirstOrThrow({ where: { caregiverId: arjun.id } })).id, "FULL_ACCESS"], P)).r.ok === false);
  check("caregiver cannot switch to unrelated patient", (await call("switchPatient", [ramesh.id.replace(/.$/, "0")], P)).r.ok === false);
  check("caregiver sees patient switcher", (await page("/dashboard", P)).html.includes("Caring for"));

  // ── Care Circle management ──
  area = "Care Circle";
  const arjunM = await db.careCircleMember.findFirstOrThrow({ where: { caregiverId: arjun.id } });
  check("patient changes permission", (await call("updateMemberPermission", [arjunM.id, "VIEW_RECORDS"], R)).r.ok === true);
  check("new permission takes effect immediately", (await page("/records", A)).html.includes("Lipid Profile") && (await page("/medications", A)).html.includes("have access to this section"));
  await call("updateMemberPermission", [arjunM.id, "VIEW_REMINDERS"], R);
  check("self-invite rejected", (await call("inviteCaregiver", [{ email: "ramesh.demo@curaloop.test", permission: "FULL_ACCESS" }], R)).r.ok === false);
  check("existing member re-invite rejected", (await call("inviteCaregiver", [{ email: "priya.demo@curaloop.test", permission: "FULL_ACCESS" }], R)).r.ok === false);
  check("invite unregistered email", (await call("inviteCaregiver", [{ email: `cg.${email}`, permission: "VIEW_RECORDS" }], R)).r.ok === true);
  check("duplicate pending invite rejected", (await call("inviteCaregiver", [{ email: `cg.${email}`, permission: "VIEW_RECORDS" }], R)).r.ok === false);
  check("invitee sees invitation", (await page("/care-circle", cgC)).html.includes("invited you to their Care Circle"));
  const inv = await db.careCircleInvitation.findFirstOrThrow({ where: { email: `cg.${email}`, status: "PENDING" } });
  check("invitee declines", (await call("respondInvitation", [inv.id, false], cgC, "/care-circle")).r.ok === true);
  await call("inviteCaregiver", [{ email: `cg.${email}`, permission: "VIEW_RECORDS" }], R);
  const inv2 = await db.careCircleInvitation.findFirstOrThrow({ where: { email: `cg.${email}`, status: "PENDING" } });
  check("patient cancels pending invite", (await call("cancelInvitation", [inv2.id], R)).r.ok === true);
  check("cancelled invite can't be accepted", (await call("respondInvitation", [inv2.id, true], cgC, "/care-circle")).r.ok === false);
  check("audit log shown to patient", (await page("/care-circle", R)).html.includes("Access &amp; sharing log"));

  // ── Notifications ──
  area = "Notifications";
  check("daily reminder generated", (await db.notification.count({ where: { userId: ramesh.id, type: "MEDICATION" } })) > 0);
  const n = await db.notification.findFirstOrThrow({ where: { userId: ramesh.id, read: false } });
  check("mark one read", (await call("markNotificationRead", [n.id], R)).r.ok === true && (await db.notification.findUniqueOrThrow({ where: { id: n.id } })).read);
  const otherN = await db.notification.findFirst({ where: { userId: priya.id, read: false } });
  if (otherN) {
    await call("markNotificationRead", [otherN.id], R);
    check("cannot mark another user's notification", !(await db.notification.findUniqueOrThrow({ where: { id: otherN.id } })).read);
  }
  check("mark all read", (await call("markAllNotificationsRead", [], R)).r.ok === true && (await db.notification.count({ where: { userId: ramesh.id, read: false } })) === 0);
  check("page shows all-caught-up", (await page("/notifications", R)).html.includes("all caught up"));

  // ── Rate limiting ──
  area = "Security";
  let limited = false;
  for (let i = 0; i < 10; i++) {
    const r = await call("loginAction", [{ email: "ratelimit@curaloop.test", password: "wrongpass1" }]);
    if (r.r.error?.includes("Too many")) { limited = true; break; }
  }
  check("login rate limit after repeated failures", limited);
  check("open-redirect blocked on login next=", (await call("loginAction", [{ email: "priya.demo@curaloop.test", password: "Demo@1234", next: "//evil.com" }])).r.redirectTo === "/dashboard");

  // cleanup
  await db.user.deleteMany({ where: { email: { in: [email, `cg.${email}`] } } });

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  process.exit(failed.length ? 1 : 0);
}
main().finally(() => db.$disconnect());
