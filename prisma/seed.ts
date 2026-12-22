/**
 * DEMO DATA — entirely synthetic. Not real patients, not genuine clinical records.
 * Run: npm run db:seed
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";

const db = new PrismaClient();
const STORAGE = path.resolve(process.cwd(), process.env.STORAGE_DIR || "./storage");
const PASSWORD = "Demo@1234";
const DB_STORAGE = process.env.STORAGE_DRIVER === "db";

async function putFile(key: string, buf: Buffer) {
  if (DB_STORAGE) {
    await db.storedFile.create({ data: { key, data: new Uint8Array(buf) } });
    return;
  }
  await fs.mkdir(path.dirname(path.join(STORAGE, key)), { recursive: true });
  await fs.writeFile(path.join(STORAGE, key), buf);
}

/** Build a minimal valid single-page PDF containing text lines (Helvetica). */
function makePdf(lines: string[]) {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const content =
    "BT /F1 11 Tf 50 790 Td 15 TL " + lines.map((l) => `(${esc(l)}) Tj T*`).join(" ") + " ET";
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(out));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

const BANNER = "*** DEMO DATA - SYNTHETIC SAMPLE - NOT A GENUINE CLINICAL RECORD ***";

const REPORTS = [
  {
    title: "HbA1c & Fasting Glucose",
    category: "LAB_REPORT",
    facility: "Sample Diagnostics Lab (Demo)",
    monthsAgo: 1,
    lines: [
      BANNER, "", "SAMPLE DIAGNOSTICS LAB (DEMO)", "Patient: Ramesh Kumar (demo)   Age/Sex: 58/M", "Test: Diabetes Panel", "",
      "Test Name                Result      Units     Reference Range",
      "HbA1c (Glycated Hb)      7.4         %         4.0 - 5.6",
      "Fasting Plasma Glucose   136         mg/dL     70 - 99",
      "Estimated Avg Glucose    166         mg/dL     -", "",
      "Method: HPLC. Sample: EDTA whole blood / Fluoride plasma.",
      "Interpretation to be done by the treating physician.", BANNER,
    ],
  },
  {
    title: "Lipid Profile",
    category: "LAB_REPORT",
    facility: "Sample Diagnostics Lab (Demo)",
    monthsAgo: 4,
    lines: [
      BANNER, "", "SAMPLE DIAGNOSTICS LAB (DEMO)", "Patient: Ramesh Kumar (demo)", "Test: Lipid Profile (Fasting)", "",
      "Total Cholesterol        212    mg/dL    < 200",
      "Triglycerides            168    mg/dL    < 150",
      "HDL Cholesterol          41     mg/dL    > 40",
      "LDL Cholesterol (calc)   137    mg/dL    < 100",
      "VLDL                     34     mg/dL    < 30", "", BANNER,
    ],
  },
  {
    title: "Prescription - Diabetes & BP Review",
    category: "PRESCRIPTION",
    facility: "Demo City Clinic",
    monthsAgo: 6,
    lines: [
      BANNER, "", "DEMO CITY CLINIC - OPD PRESCRIPTION", "Patient: Ramesh Kumar (demo), 58 y", "Doctor: Dr. A. Sharma (fictional)", "",
      "Documented: Type 2 Diabetes Mellitus, Essential Hypertension", "",
      "Rx:",
      "1. Metformin 500 mg - 1 tablet twice daily after meals",
      "2. Amlodipine 5 mg - 1 tablet once daily in the morning", "",
      "Advice: Review after 3 months with HbA1c and lipid profile.", BANNER,
    ],
  },
];

async function main() {
  const emails = ["ramesh.demo@curaloop.test", "priya.demo@curaloop.test", "arjun.demo@curaloop.test"];
  // Deploy builds pass --if-missing so redeploys never wipe existing demo data.
  if (process.argv.includes("--if-missing") && (await db.user.findUnique({ where: { email: emails[0] } }))) {
    console.log("Demo data already present, skipping seed.");
    return;
  }
  console.log("Seeding DEMO DATA (synthetic)…");
  const old = await db.user.findMany({ where: { email: { in: emails } }, select: { id: true } });
  for (const u of old) {
    if (DB_STORAGE) await db.storedFile.deleteMany({ where: { key: { startsWith: `${u.id}/` } } });
    else await fs.rm(path.join(STORAGE, u.id), { recursive: true, force: true });
  }
  await db.user.deleteMany({ where: { email: { in: emails } } });

  const hash = await bcrypt.hash(PASSWORD, 12);
  const dob = new Date();
  dob.setFullYear(dob.getFullYear() - 58, 2, 14);

  const ramesh = await db.user.create({
    data: {
      email: emails[0]!,
      name: "Ramesh Kumar",
      role: "PATIENT",
      onboarded: true,
      passwordHash: hash,
      profile: {
        create: {
          dateOfBirth: dob,
          gender: "Male",
          bloodGroup: "B+",
          allergies: "Sulfa drugs (demo)",
          emergencyName: "Priya Kumar",
          emergencyPhone: "+91 90000 00000",
          emergencyRelation: "Daughter",
        },
      },
      conditions: {
        create: [
          { name: "Type 2 Diabetes", notes: "Documented by Dr. A. Sharma (demo)" },
          { name: "Hypertension", notes: "Documented by Dr. A. Sharma (demo)" },
        ],
      },
    },
  });
  const priya = await db.user.create({ data: { email: emails[1]!, name: "Priya Kumar", role: "CAREGIVER", onboarded: true, passwordHash: hash, profile: { create: {} } } });
  const arjun = await db.user.create({ data: { email: emails[2]!, name: "Arjun Kumar", role: "CAREGIVER", onboarded: true, passwordHash: hash, profile: { create: {} } } });

  // Reports + timeline
  for (const r of REPORTS) {
    const buf = makePdf(r.lines);
    const key = `${ramesh.id}/${crypto.randomUUID()}.pdf`;
    await putFile(key, buf);
    const date = new Date();
    date.setMonth(date.getMonth() - r.monthsAgo);
    const doc = await db.medicalDocument.create({
      data: {
        userId: ramesh.id,
        title: `${r.title} (Demo)`,
        category: r.category,
        facility: r.facility,
        documentDate: date,
        fileKey: key,
        fileName: `${r.title.replace(/[^\w]+/g, "_")}_DEMO.pdf`,
        mimeType: "application/pdf",
        sizeBytes: buf.length,
        extractedText: r.lines.join("\n"),
        isDemo: true,
      },
    });
    await db.timelineEvent.create({
      data: { userId: ramesh.id, type: r.category === "LAB_REPORT" ? "LAB_TEST" : "PRESCRIPTION", title: doc.title, detail: r.facility, date, documentId: doc.id },
    });
  }

  // Medications (as prescribed in demo prescription)
  const start = new Date();
  start.setMonth(start.getMonth() - 6);
  const metformin = await db.medication.create({
    data: { userId: ramesh.id, name: "Metformin", dosage: "500 mg · 1 tablet after meals", morning: true, evening: true, startDate: start, doctor: "Dr. A. Sharma (demo)" },
  });
  const amlo = await db.medication.create({
    data: { userId: ramesh.id, name: "Amlodipine", dosage: "5 mg · 1 tablet", morning: true, evening: false, startDate: start, doctor: "Dr. A. Sharma (demo)" },
  });
  for (const m of [metformin, amlo])
    await db.timelineEvent.create({ data: { userId: ramesh.id, type: "MEDICATION", title: `Started ${m.name}`, detail: m.dosage, date: start, sourceId: m.id } });

  // Past 6 days of medication logs
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const logs = [];
  for (let i = 1; i <= 6; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    logs.push(
      { medicationId: metformin.id, date: key(d), slot: "MORNING", status: "TAKEN" },
      { medicationId: metformin.id, date: key(d), slot: "EVENING", status: i === 3 ? "SKIPPED" : "TAKEN" },
      { medicationId: amlo.id, date: key(d), slot: "MORNING", status: i === 5 ? "SKIPPED" : "TAKEN" },
    );
  }
  await db.medicationLog.createMany({ data: logs });

  // Appointments: one upcoming, one completed
  const next = new Date();
  next.setDate(next.getDate() + 6);
  next.setHours(10, 30, 0, 0);
  const past = new Date();
  past.setMonth(past.getMonth() - 1);
  past.setHours(11, 0, 0, 0);
  const a1 = await db.appointment.create({
    data: { userId: ramesh.id, doctor: "Dr. A. Sharma (demo)", hospital: "Demo City Clinic", dateTime: next, purpose: "Quarterly diabetes & BP review", notes: "Bring latest HbA1c report" },
  });
  const a2 = await db.appointment.create({
    data: { userId: ramesh.id, doctor: "Dr. N. Iyer (demo)", hospital: "Demo Eye Centre", dateTime: past, purpose: "Annual eye check-up", status: "COMPLETED" },
  });
  for (const a of [a1, a2])
    await db.timelineEvent.create({ data: { userId: ramesh.id, type: "APPOINTMENT", title: `Appointment with ${a.doctor}`, detail: a.purpose, date: a.dateTime, sourceId: a.id } });

  // Care circle: Priya full access, Arjun reminders only
  await db.careCircleMember.createMany({
    data: [
      { patientId: ramesh.id, caregiverId: priya.id, permission: "FULL_ACCESS", relation: "Daughter" },
      { patientId: ramesh.id, caregiverId: arjun.id, permission: "VIEW_REMINDERS", relation: "Son" },
    ],
  });
  await db.auditLog.createMany({
    data: [
      { actorId: ramesh.id, patientId: ramesh.id, action: "CAREGIVER_INVITED", target: priya.email },
      { actorId: priya.id, patientId: ramesh.id, action: "INVITATION_ACCEPTED", target: priya.email },
      { actorId: arjun.id, patientId: ramesh.id, action: "INVITATION_ACCEPTED", target: arjun.email },
    ],
  });
  await db.notification.createMany({
    data: [
      { userId: ramesh.id, type: "INVITE_ACCEPTED", title: "Priya Kumar joined your Care Circle", link: "/care-circle" },
      { userId: ramesh.id, type: "INVITE_ACCEPTED", title: "Arjun Kumar joined your Care Circle", link: "/care-circle" },
    ],
  });

  console.log(`Done. Log in as ${emails.join(" / ")} with password ${PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
