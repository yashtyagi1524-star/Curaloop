import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getContext } from "@/lib/permissions";
import { ensureDailyReminders } from "@/lib/page";
import { AppNav } from "@/components/nav";
import { DISCLAIMER } from "@/lib/constants";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Checked here (outside the loading boundary) so it is a real HTTP redirect.
  if (user.role === "PATIENT" && !user.onboarded) redirect("/onboarding");
  const ctx = await getContext();
  if (ctx) await ensureDailyReminders(user.id, ctx.patientId);
  const [unread, memberships] = await Promise.all([
    db.notification.count({ where: { userId: user.id, read: false } }),
    user.role === "CAREGIVER"
      ? db.careCircleMember.findMany({ where: { caregiverId: user.id }, include: { patient: { select: { id: true, name: true } } } })
      : Promise.resolve([]),
  ]);

  return (
    <div className="min-h-screen">
      <AppNav
        user={user}
        unread={unread}
        patients={memberships.map((m) => m.patient)}
        activePatientId={ctx?.patientId}
      />
      <main className="pb-24 lg:pb-10 lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10 animate-fade-up">{children}</div>
        <p className="mx-auto max-w-6xl px-4 pb-6 text-[11px] leading-relaxed text-slate-400 sm:px-6 lg:px-10">{DISCLAIMER}</p>
      </main>
    </div>
  );
}
