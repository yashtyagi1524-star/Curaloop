import "server-only";
import { db } from "./db";
import { todayKey } from "./utils";
import type { Dose } from "@/components/med-checklist";

/** Today's dose list for a patient, merged with today's logs. */
export async function getTodayDoses(patientId: string): Promise<Dose[]> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start.getTime() + 86400000);
  const meds = await db.medication.findMany({
    where: { userId: patientId, active: true, startDate: { lt: end }, OR: [{ endDate: null }, { endDate: { gte: start } }] },
    include: { logs: { where: { date: todayKey() } } },
    orderBy: { name: "asc" },
  });
  const doses: Dose[] = [];
  for (const m of meds) {
    for (const slot of ["MORNING", "EVENING"] as const) {
      if ((slot === "MORNING" && !m.morning) || (slot === "EVENING" && !m.evening)) continue;
      const log = m.logs.find((l) => l.slot === slot);
      doses.push({ medId: m.id, name: m.name, dosage: m.dosage, slot, status: (log?.status as Dose["status"]) ?? null });
    }
  }
  return doses.sort((a, b) => (a.slot === b.slot ? 0 : a.slot === "MORNING" ? -1 : 1));
}

/** Adherence for the last 7 days (taken / logged+expected). */
export async function getWeeklyAdherence(patientId: string) {
  const days: { key: string; label: string; taken: number; skipped: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push({ key: todayKey(d), label: d.toLocaleDateString("en-IN", { weekday: "short" }), taken: 0, skipped: 0 });
  }
  const logs = await db.medicationLog.findMany({
    where: { date: { in: days.map((d) => d.key) }, medication: { userId: patientId } },
    select: { date: true, status: true },
  });
  for (const l of logs) {
    const day = days.find((d) => d.key === l.date);
    if (!day) continue;
    if (l.status === "TAKEN") day.taken++;
    else day.skipped++;
  }
  return days;
}
