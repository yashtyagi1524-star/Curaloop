import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "./db";
import { getCurrentUser, PATIENT_COOKIE, type CurrentUser } from "./auth";
import type { Permission } from "./constants";
import { can, type Access } from "./access";
export { can, type Access };

export type Ctx = {
  user: CurrentUser;
  patientId: string;
  patientName: string;
  access: Access;
};

/**
 * Resolves whose data the current request operates on.
 * Patients always act on themselves. Caregivers act on a patient selected via
 * cookie, but the membership is re-checked in the DB on EVERY request, so a
 * revoked caregiver loses access immediately.
 */
export const getContext = cache(async (): Promise<Ctx | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  if (user.role === "PATIENT") {
    return { user, patientId: user.id, patientName: user.name, access: "OWNER" };
  }
  const memberships = await db.careCircleMember.findMany({
    where: { caregiverId: user.id },
    include: { patient: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });
  if (memberships.length === 0) return null;
  const selected = (await cookies()).get(PATIENT_COOKIE)?.value;
  const m = memberships.find((x) => x.patientId === selected) ?? memberships[0];
  return {
    user,
    patientId: m.patientId,
    patientName: m.patient.name,
    access: m.permission as Permission,
  };
});

export class AuthzError extends Error {
  status = 403;
}

export async function requireCtx(check?: (a: Access) => boolean): Promise<Ctx> {
  const ctx = await getContext();
  if (!ctx) throw new AuthzError("Not authorized");
  if (check && !check(ctx.access)) throw new AuthzError("You do not have permission for this action");
  return ctx;
}
