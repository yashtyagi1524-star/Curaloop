import "server-only";
import { db } from "./db";

export async function audit(actorId: string, patientId: string, action: string, target?: string) {
  await db.auditLog.create({ data: { actorId, patientId, action, target } });
}

export async function notify(
  userId: string,
  type: string,
  title: string,
  body?: string,
  link?: string,
) {
  await db.notification.create({ data: { userId, type, title, body, link } });
}

/** Notify the patient and every caregiver allowed to see reminders. */
export async function notifyCircle(patientId: string, type: string, title: string, body?: string, link?: string) {
  const members = await db.careCircleMember.findMany({
    where: { patientId, permission: { in: ["VIEW_REMINDERS", "FULL_ACCESS"] } },
    select: { caregiverId: true },
  });
  await db.notification.createMany({
    data: [patientId, ...members.map((m) => m.caregiverId)].map((userId) => ({
      userId,
      type,
      title,
      body,
      link,
    })),
  });
}
