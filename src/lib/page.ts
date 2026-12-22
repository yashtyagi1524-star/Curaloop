import "server-only";
import { redirect } from "next/navigation";
import { requireUser } from "./auth";
import { getContext, type Access, type Ctx } from "./permissions";
import { db } from "./db";
import { todayKey } from "./utils";

/**
 * Page guard. Redirects unauthenticated users, un-onboarded patients and
 * caregivers without a patient. Returns { ctx, allowed }.
 */
export async function pageCtx(check?: (a: Access) => boolean): Promise<{ ctx: Ctx; allowed: boolean }> {
  const user = await requireUser();
  if (user.role === "PATIENT" && !user.onboarded) redirect("/onboarding");
  const ctx = await getContext();
  if (!ctx) redirect("/care-circle");
  return { ctx, allowed: check ? check(ctx.access) : true };
}

/** Creates today's in-app reminders once per day (meds + appointments in next 24h). */
export async function ensureDailyReminders(userId: string, patientId: string) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const already = await db.notification.findFirst({
    where: { userId, type: "MEDICATION", createdAt: { gte: start } },
  });
  if (already) return;
  const now = new Date();
  const [meds, appts, patient] = await Promise.all([
    db.medication.findMany({
      where: { userId: patientId, active: true, startDate: { lte: now }, OR: [{ endDate: null }, { endDate: { gte: start } }] },
    }),
    db.appointment.findMany({
      where: { userId: patientId, status: "SCHEDULED", dateTime: { gte: now, lte: new Date(now.getTime() + 86400000) } },
    }),
    db.user.findUnique({ where: { id: patientId }, select: { name: true } }),
  ]);
  const who = userId === patientId ? "your" : `${patient?.name}'s`;
  const data = [];
  if (meds.length)
    data.push({
      userId,
      type: "MEDICATION",
      title: `Today's medications (${todayKey()})`,
      body: `${meds.length} medication${meds.length > 1 ? "s" : ""} on ${who} schedule: ${meds.map((m) => m.name).join(", ")}`,
      link: "/medications",
    });
  for (const a of appts)
    data.push({ userId, type: "APPOINTMENT", title: `Upcoming: ${a.doctor}`, body: `${a.purpose} — within 24 hours`, link: "/appointments" });
  if (data.length) await db.notification.createMany({ data });
}
