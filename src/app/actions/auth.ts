"use server";
import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { notify } from "@/lib/events";
import type { ActionResult } from "@/lib/utils";

const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Password must contain a letter")
    .regex(/[0-9]/, "Password must contain a number"),
  role: z.enum(["PATIENT", "CAREGIVER"]),
});

async function ip() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export async function registerAction(fd: FormData): Promise<ActionResult> {
  if (!rateLimit(`register:${await ip()}`, 10, 15 * 60_000))
    return { ok: false, error: "Too many attempts. Please wait a few minutes." };
  const parsed = RegisterSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const { name, email, password, role } = parsed.data;

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return { ok: false, error: "An account with this email already exists" };

  const user = await db.user.create({
    data: {
      name,
      email,
      role,
      passwordHash: await bcrypt.hash(password, 12),
      onboarded: role === "CAREGIVER",
      profile: { create: {} },
    },
  });
  // Surface any pending invitations for this email.
  const invites = await db.careCircleInvitation.findMany({
    where: { email, status: "PENDING" },
    include: { patient: { select: { name: true } } },
  });
  for (const inv of invites)
    await notify(user.id, "INVITATION", `${inv.patient.name} invited you to their Care Circle`, undefined, "/care-circle");

  await createSession(user.id);
  return { ok: true, redirectTo: role === "PATIENT" ? "/onboarding" : "/care-circle" };
}

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
  next: z.string().optional(),
});

export async function loginAction(fd: FormData): Promise<ActionResult> {
  const parsed = LoginSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const { email, password, next } = parsed.data;
  if (!rateLimit(`login:${await ip()}:${email}`, 8, 15 * 60_000))
    return { ok: false, error: "Too many login attempts. Please wait 15 minutes." };

  const user = await db.user.findUnique({ where: { email } });
  // Constant-ish time: always run a bcrypt compare.
  const ok = await bcrypt.compare(password, user?.passwordHash ?? "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv");
  if (!user || !ok) return { ok: false, error: "Invalid email or password" };

  await createSession(user.id);
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  if (user.role === "PATIENT" && !user.onboarded) return { ok: true, redirectTo: "/onboarding" };
  return { ok: true, redirectTo: safeNext ?? "/dashboard" };
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

const OnboardingSchema = z.object({
  name: z.string().trim().min(2).max(100),
  dateOfBirth: z.coerce.date().max(new Date(), "Date of birth cannot be in the future"),
  gender: z.string().max(30).optional(),
  bloodGroup: z.string().max(5).optional(),
  allergies: z.string().max(500).optional(),
  conditions: z.string().max(500).optional(),
  emergencyName: z.string().max(100).optional(),
  emergencyPhone: z.string().max(30).optional(),
  emergencyRelation: z.string().max(50).optional(),
});

export async function onboardingAction(fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  if (user.role !== "PATIENT") return { ok: false, error: "Only patients complete onboarding" };
  const parsed = OnboardingSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const { name, conditions, ...p } = parsed.data;
  const empty = (s?: string) => (s && s.trim() ? s.trim() : null);

  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { name, onboarded: true } });
    await tx.userProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        dateOfBirth: p.dateOfBirth,
        gender: empty(p.gender),
        bloodGroup: empty(p.bloodGroup),
        allergies: empty(p.allergies),
        emergencyName: empty(p.emergencyName),
        emergencyPhone: empty(p.emergencyPhone),
        emergencyRelation: empty(p.emergencyRelation),
      },
      update: {
        dateOfBirth: p.dateOfBirth,
        gender: empty(p.gender),
        bloodGroup: empty(p.bloodGroup),
        allergies: empty(p.allergies),
        emergencyName: empty(p.emergencyName),
        emergencyPhone: empty(p.emergencyPhone),
        emergencyRelation: empty(p.emergencyRelation),
      },
    });
    const names = (conditions ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
    if (names.length) await tx.condition.createMany({ data: names.map((n) => ({ userId: user.id, name: n })) });
  });
  return { ok: true, message: "Profile saved", redirectTo: "/dashboard" };
}
