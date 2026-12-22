"use server";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { PATIENT_COOKIE, requireUser } from "@/lib/auth";
import { AuthzError, can, requireCtx } from "@/lib/permissions";
import { audit, notify, notifyCircle } from "@/lib/events";
import { DOC_CATEGORY_KEYS, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB, PERMISSION_KEYS, PERMISSIONS } from "@/lib/constants";
import { deleteFile, readFile, saveFile, sniffMime } from "@/lib/storage";
import { extractPdfText } from "@/lib/extract";
import { AIUnavailableError, explainDocument } from "@/lib/ai";
import { rateLimit } from "@/lib/rate-limit";
import { todayKey, type ActionResult } from "@/lib/utils";

/** Wraps an action: converts validation/authz errors into user-friendly results. */
async function guard(fn: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AuthzError) return { ok: false, error: e.message };
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Invalid input" };
    console.error(e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

const opt = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((s) => (s ? s : null));
const id = z.string().uuid();

// ───────────────────────── Documents ─────────────────────────

const DocMeta = z.object({
  title: z.string().trim().min(2, "Title is required").max(150),
  category: z.enum(DOC_CATEGORY_KEYS),
  facility: opt,
  documentDate: z.coerce.date().max(new Date(Date.now() + 86400000), "Document date cannot be in the future"),
});

export async function uploadDocument(fd: FormData) {
  return guard(async () => {
    const ctx = await requireCtx(can.edit);
    if (!rateLimit(`upload:${ctx.user.id}`, 30, 60 * 60_000)) return { ok: false, error: "Upload limit reached. Try later." };
    const meta = DocMeta.parse(Object.fromEntries(fd));
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Please choose a file" };
    if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: `File is larger than ${MAX_UPLOAD_MB} MB` };
    const buf = Buffer.from(await file.arrayBuffer());
    const mime = sniffMime(buf);
    if (!mime) return { ok: false, error: "Only PDF, JPG and PNG files are allowed" };
    const ext = mime === "application/pdf" ? "pdf" : mime === "image/png" ? "png" : "jpg";
    const fileKey = await saveFile(ctx.patientId, buf, ext);

    let extractedText: string | null = null;
    if (mime === "application/pdf") {
      try {
        extractedText = await extractPdfText(buf);
      } catch (e) {
        console.error("PDF text extraction failed:", e);
        extractedText = null;
      }
    }

    const doc = await db.medicalDocument.create({
      data: {
        userId: ctx.patientId,
        ...meta,
        fileKey,
        fileName: file.name.slice(0, 200),
        mimeType: mime,
        sizeBytes: file.size,
        extractedText,
      },
    });
    const evType = meta.category === "LAB_REPORT" ? "LAB_TEST" : meta.category === "PRESCRIPTION" ? "PRESCRIPTION" : "DOCUMENT";
    await db.timelineEvent.create({
      data: { userId: ctx.patientId, type: evType, title: meta.title, detail: meta.facility, date: meta.documentDate, documentId: doc.id },
    });
    await audit(ctx.user.id, ctx.patientId, "DOCUMENT_UPLOADED", doc.id);
    return { ok: true, message: "Document uploaded securely", redirectTo: `/records/${doc.id}` };
  });
}

export async function deleteDocument(docId: string) {
  return guard(async () => {
    const ctx = await requireCtx(can.edit);
    const doc = await db.medicalDocument.findFirst({ where: { id: id.parse(docId), userId: ctx.patientId } });
    if (!doc) return { ok: false, error: "Document not found" };
    await db.$transaction([
      db.timelineEvent.deleteMany({ where: { documentId: doc.id, userId: ctx.patientId } }),
      db.medicalDocument.delete({ where: { id: doc.id } }),
    ]);
    await deleteFile(doc.fileKey);
    await audit(ctx.user.id, ctx.patientId, "DOCUMENT_DELETED", doc.title);
    return { ok: true, message: "Document deleted", redirectTo: "/records" };
  });
}

export async function generateExplanation(docId: string) {
  return guard(async () => {
    const ctx = await requireCtx(can.edit);
    if (!rateLimit(`ai:${ctx.user.id}`, 20, 60 * 60_000)) return { ok: false, error: "AI limit reached. Try again later." };
    const doc = await db.medicalDocument.findFirst({ where: { id: id.parse(docId), userId: ctx.patientId } });
    if (!doc) return { ok: false, error: "Document not found" };

    await db.medicalDocument.update({ where: { id: doc.id }, data: { status: "PROCESSING" } });
    try {
      let input: Parameters<typeof explainDocument>[0];
      if (doc.mimeType === "application/pdf") {
        if (!doc.extractedText || doc.extractedText.length < 20)
          throw new AIUnavailableError(
            "No readable text was found in this PDF (it may be a scanned image). Upload it as a JPG/PNG photo so the AI can read it.",
          );
        input = { text: doc.extractedText };
      } else {
        const buf = await readFile(doc.fileKey);
        input = { image: { mime: doc.mimeType, base64: buf.toString("base64") } };
      }
      const { explanation, model } = await explainDocument(input);
      await db.aIExplanation.upsert({
        where: { documentId: doc.id },
        create: { documentId: doc.id, content: JSON.stringify(explanation), model },
        update: { content: JSON.stringify(explanation), model },
      });
      await db.medicalDocument.update({ where: { id: doc.id }, data: { status: "EXPLAINED" } });
      await notify(ctx.patientId, "DOCUMENT", "AI explanation ready", doc.title, `/records/${doc.id}`);
      await audit(ctx.user.id, ctx.patientId, "AI_EXPLANATION_GENERATED", doc.id);
      return { ok: true, message: "Explanation generated" };
    } catch (e) {
      await db.medicalDocument.update({ where: { id: doc.id }, data: { status: "FAILED" } });
      if (e instanceof AIUnavailableError) return { ok: false, error: e.message };
      throw e;
    }
  });
}

// ───────────────────────── Medications ─────────────────────────

const MedSchema = z
  .object({
    name: z.string().trim().min(1, "Medicine name is required").max(120),
    dosage: z.string().trim().min(1, "Enter the dosage exactly as prescribed").max(120),
    morning: z.literal("on").optional(),
    evening: z.literal("on").optional(),
    startDate: z.coerce.date(),
    endDate: z
      .string()
      .optional()
      .transform((s) => (s ? new Date(s) : null)),
    doctor: opt,
    active: z.literal("on").optional(),
  })
  .refine((m) => m.morning || m.evening, "Select at least one time (morning or evening)")
  .refine((m) => !m.endDate || m.endDate >= m.startDate, "End date must be after start date");

function medData(fd: FormData) {
  const m = MedSchema.parse(Object.fromEntries(fd));
  return {
    name: m.name,
    dosage: m.dosage,
    morning: !!m.morning,
    evening: !!m.evening,
    startDate: m.startDate,
    endDate: m.endDate,
    doctor: m.doctor,
    active: !!m.active,
  };
}

export async function createMedication(fd: FormData) {
  return guard(async () => {
    const ctx = await requireCtx(can.edit);
    const data = medData(fd);
    const med = await db.medication.create({ data: { ...data, userId: ctx.patientId } });
    await db.timelineEvent.create({
      data: { userId: ctx.patientId, type: "MEDICATION", title: `Started ${med.name}`, detail: med.dosage, date: med.startDate, sourceId: med.id },
    });
    await audit(ctx.user.id, ctx.patientId, "MEDICATION_CREATED", med.id);
    return { ok: true, message: "Medication added" };
  });
}

export async function updateMedication(medId: string, fd: FormData) {
  return guard(async () => {
    const ctx = await requireCtx(can.edit);
    const res = await db.medication.updateMany({ where: { id: id.parse(medId), userId: ctx.patientId }, data: medData(fd) });
    if (res.count === 0) return { ok: false, error: "Medication not found" };
    await audit(ctx.user.id, ctx.patientId, "MEDICATION_UPDATED", medId);
    return { ok: true, message: "Medication updated" };
  });
}

export async function deleteMedication(medId: string) {
  return guard(async () => {
    const ctx = await requireCtx(can.edit);
    const res = await db.medication.deleteMany({ where: { id: id.parse(medId), userId: ctx.patientId } });
    if (res.count === 0) return { ok: false, error: "Medication not found" };
    await db.timelineEvent.deleteMany({ where: { sourceId: medId, userId: ctx.patientId } });
    await audit(ctx.user.id, ctx.patientId, "MEDICATION_DELETED", medId);
    return { ok: true, message: "Medication removed" };
  });
}

const LogSchema = z.object({ slot: z.enum(["MORNING", "EVENING"]), status: z.enum(["TAKEN", "SKIPPED"]) });

export async function logMedication(medId: string, slot: string, status: string) {
  return guard(async () => {
    // Caregivers with reminder access may help tick the checklist.
    const ctx = await requireCtx(can.viewReminders);
    const l = LogSchema.parse({ slot, status });
    const med = await db.medication.findFirst({ where: { id: id.parse(medId), userId: ctx.patientId } });
    if (!med) return { ok: false, error: "Medication not found" };
    const date = todayKey();
    await db.medicationLog.upsert({
      where: { medicationId_date_slot: { medicationId: med.id, date, slot: l.slot } },
      create: { medicationId: med.id, date, slot: l.slot, status: l.status, recordedById: ctx.user.id },
      update: { status: l.status, recordedById: ctx.user.id },
    });
    await audit(ctx.user.id, ctx.patientId, `MEDICATION_${l.status}`, `${med.name} ${l.slot}`);
    return { ok: true, message: `${med.name} marked as ${l.status.toLowerCase()}` };
  });
}

// ───────────────────────── Appointments ─────────────────────────

const ApptSchema = z.object({
  doctor: z.string().trim().min(2, "Doctor name is required").max(120),
  hospital: opt,
  dateTime: z.coerce.date({ message: "Enter a valid date and time" }),
  purpose: z.string().trim().min(2, "Purpose is required").max(200),
  notes: opt,
  status: z.enum(["SCHEDULED", "COMPLETED", "CANCELLED"]).default("SCHEDULED"),
});

export async function createAppointment(fd: FormData) {
  return guard(async () => {
    const ctx = await requireCtx(can.edit);
    const a = ApptSchema.parse(Object.fromEntries(fd));
    if (a.status === "SCHEDULED" && a.dateTime < new Date(Date.now() - 60_000))
      return { ok: false, error: "A scheduled appointment must be in the future" };
    const appt = await db.appointment.create({ data: { ...a, userId: ctx.patientId } });
    await db.timelineEvent.create({
      data: { userId: ctx.patientId, type: "APPOINTMENT", title: `Appointment with ${a.doctor}`, detail: a.purpose, date: a.dateTime, sourceId: appt.id },
    });
    await notifyCircle(ctx.patientId, "APPOINTMENT", `Appointment scheduled with ${a.doctor}`, a.purpose, "/appointments");
    await audit(ctx.user.id, ctx.patientId, "APPOINTMENT_CREATED", appt.id);
    return { ok: true, message: "Appointment scheduled" };
  });
}

export async function updateAppointment(apptId: string, fd: FormData) {
  return guard(async () => {
    const ctx = await requireCtx(can.edit);
    const a = ApptSchema.parse(Object.fromEntries(fd));
    const res = await db.appointment.updateMany({ where: { id: id.parse(apptId), userId: ctx.patientId }, data: a });
    if (res.count === 0) return { ok: false, error: "Appointment not found" };
    await db.timelineEvent.updateMany({
      where: { sourceId: apptId, userId: ctx.patientId },
      data: { title: `Appointment with ${a.doctor}`, detail: a.purpose, date: a.dateTime },
    });
    await audit(ctx.user.id, ctx.patientId, "APPOINTMENT_UPDATED", apptId);
    return { ok: true, message: "Appointment updated" };
  });
}

export async function setAppointmentStatus(apptId: string, status: "COMPLETED" | "CANCELLED") {
  return guard(async () => {
    const ctx = await requireCtx(can.edit);
    const s = z.enum(["COMPLETED", "CANCELLED"]).parse(status);
    const res = await db.appointment.updateMany({ where: { id: id.parse(apptId), userId: ctx.patientId }, data: { status: s } });
    if (res.count === 0) return { ok: false, error: "Appointment not found" };
    return { ok: true, message: s === "COMPLETED" ? "Marked as completed" : "Appointment cancelled" };
  });
}

export async function deleteAppointment(apptId: string) {
  return guard(async () => {
    const ctx = await requireCtx(can.edit);
    const res = await db.appointment.deleteMany({ where: { id: id.parse(apptId), userId: ctx.patientId } });
    if (res.count === 0) return { ok: false, error: "Appointment not found" };
    await db.timelineEvent.deleteMany({ where: { sourceId: apptId, userId: ctx.patientId } });
    await audit(ctx.user.id, ctx.patientId, "APPOINTMENT_DELETED", apptId);
    return { ok: true, message: "Appointment deleted" };
  });
}

// ───────────────────────── Profile & conditions ─────────────────────────

const ProfileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  dateOfBirth: z
    .string()
    .optional()
    .transform((s) => (s ? new Date(s) : null))
    .refine((d) => !d || d <= new Date(), "Date of birth cannot be in the future"),
  gender: opt,
  bloodGroup: opt,
  allergies: opt,
  emergencyName: opt,
  emergencyPhone: opt,
  emergencyRelation: opt,
});

export async function updateProfile(fd: FormData) {
  return guard(async () => {
    const user = await requireUser();
    const { name, ...p } = ProfileSchema.parse(Object.fromEntries(fd));
    await db.user.update({ where: { id: user.id }, data: { name } });
    await db.userProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...p }, update: p });
    return { ok: true, message: "Profile updated" };
  });
}

export async function addCondition(fd: FormData) {
  return guard(async () => {
    const ctx = await requireCtx(can.edit);
    const c = z.object({ name: z.string().trim().min(2, "Condition name is required").max(100), notes: opt }).parse(Object.fromEntries(fd));
    await db.condition.create({ data: { ...c, userId: ctx.patientId } });
    return { ok: true, message: "Condition added" };
  });
}

export async function deleteCondition(condId: string) {
  return guard(async () => {
    const ctx = await requireCtx(can.edit);
    const res = await db.condition.deleteMany({ where: { id: id.parse(condId), userId: ctx.patientId } });
    return res.count ? { ok: true, message: "Condition removed" } : { ok: false, error: "Not found" };
  });
}

// ───────────────────────── Care Circle ─────────────────────────

export async function inviteCaregiver(fd: FormData) {
  return guard(async () => {
    const ctx = await requireCtx(can.manageCircle);
    const inv = z
      .object({
        email: z.string().trim().toLowerCase().email("Enter a valid email"),
        permission: z.enum(PERMISSION_KEYS),
        relation: opt,
      })
      .parse(Object.fromEntries(fd));
    if (inv.email === ctx.user.email) return { ok: false, error: "You can't invite yourself" };
    const existingMember = await db.careCircleMember.findFirst({ where: { patientId: ctx.patientId, caregiver: { email: inv.email } } });
    if (existingMember) return { ok: false, error: "This person is already in your Care Circle" };
    const pending = await db.careCircleInvitation.findFirst({ where: { patientId: ctx.patientId, email: inv.email, status: "PENDING" } });
    if (pending) return { ok: false, error: "An invitation is already pending for this email" };

    await db.careCircleInvitation.create({ data: { ...inv, patientId: ctx.patientId } });
    const target = await db.user.findUnique({ where: { email: inv.email } });
    if (target)
      await notify(target.id, "INVITATION", `${ctx.user.name} invited you to their Care Circle`, `Access: ${PERMISSIONS[inv.permission]}`, "/care-circle");
    await audit(ctx.user.id, ctx.patientId, "CAREGIVER_INVITED", inv.email);
    return {
      ok: true,
      message: target ? "Invitation sent" : "Invitation created — they'll see it after registering with this email",
    };
  });
}

export async function respondInvitation(invId: string, accept: boolean) {
  return guard(async () => {
    const user = await requireUser();
    const inv = await db.careCircleInvitation.findFirst({
      where: { id: id.parse(invId), email: user.email, status: "PENDING" },
    });
    if (!inv) return { ok: false, error: "Invitation not found or no longer valid" };
    if (!accept) {
      await db.careCircleInvitation.update({ where: { id: inv.id }, data: { status: "DECLINED" } });
      return { ok: true, message: "Invitation declined" };
    }
    if (user.role !== "CAREGIVER") return { ok: false, error: "Only caregiver accounts can accept invitations" };
    await db.$transaction([
      db.careCircleInvitation.update({ where: { id: inv.id }, data: { status: "ACCEPTED" } }),
      db.careCircleMember.upsert({
        where: { patientId_caregiverId: { patientId: inv.patientId, caregiverId: user.id } },
        create: { patientId: inv.patientId, caregiverId: user.id, permission: inv.permission, relation: inv.relation },
        update: { permission: inv.permission, relation: inv.relation },
      }),
    ]);
    await notify(inv.patientId, "INVITE_ACCEPTED", `${user.name} joined your Care Circle`, undefined, "/care-circle");
    await audit(user.id, inv.patientId, "INVITATION_ACCEPTED", user.email);
    (await cookies()).set(PATIENT_COOKIE, inv.patientId, { httpOnly: true, sameSite: "lax", path: "/" });
    return { ok: true, message: "You've joined the Care Circle", redirectTo: "/dashboard" };
  });
}

export async function updateMemberPermission(memberId: string, permission: string) {
  return guard(async () => {
    const ctx = await requireCtx(can.manageCircle);
    const p = z.enum(PERMISSION_KEYS).parse(permission);
    const res = await db.careCircleMember.updateMany({ where: { id: id.parse(memberId), patientId: ctx.patientId }, data: { permission: p } });
    if (!res.count) return { ok: false, error: "Member not found" };
    await audit(ctx.user.id, ctx.patientId, "PERMISSION_CHANGED", `${memberId} → ${p}`);
    return { ok: true, message: `Permission set to ${PERMISSIONS[p]}` };
  });
}

export async function revokeMember(memberId: string) {
  return guard(async () => {
    const ctx = await requireCtx(can.manageCircle);
    const m = await db.careCircleMember.findFirst({ where: { id: id.parse(memberId), patientId: ctx.patientId }, include: { caregiver: true } });
    if (!m) return { ok: false, error: "Member not found" };
    await db.careCircleMember.delete({ where: { id: m.id } });
    await audit(ctx.user.id, ctx.patientId, "ACCESS_REVOKED", m.caregiver.email);
    return { ok: true, message: `Access revoked for ${m.caregiver.name}` };
  });
}

export async function cancelInvitation(invId: string) {
  return guard(async () => {
    const ctx = await requireCtx(can.manageCircle);
    const res = await db.careCircleInvitation.updateMany({
      where: { id: id.parse(invId), patientId: ctx.patientId, status: "PENDING" },
      data: { status: "REVOKED" },
    });
    return res.count ? { ok: true, message: "Invitation cancelled" } : { ok: false, error: "Not found" };
  });
}

export async function switchPatient(patientId: string) {
  return guard(async () => {
    const user = await requireUser();
    const m = await db.careCircleMember.findFirst({ where: { caregiverId: user.id, patientId: id.parse(patientId) } });
    if (!m) return { ok: false, error: "Not authorized" };
    (await cookies()).set(PATIENT_COOKIE, patientId, { httpOnly: true, sameSite: "lax", path: "/" });
    return { ok: true, message: "Switched patient" };
  });
}

// ───────────────────────── Notifications ─────────────────────────

export async function markNotificationRead(nId: string) {
  return guard(async () => {
    const user = await requireUser();
    await db.notification.updateMany({ where: { id: id.parse(nId), userId: user.id }, data: { read: true } });
    return { ok: true };
  });
}

export async function markAllNotificationsRead() {
  return guard(async () => {
    const user = await requireUser();
    await db.notification.updateMany({ where: { userId: user.id, read: false }, data: { read: true } });
    return { ok: true, message: "All caught up" };
  });
}
