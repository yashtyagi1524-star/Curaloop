import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarPlus,
  FileText,
  FileUp,
  HeartHandshake,
  History,
  MapPin,
  Pill,
  Plus,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { db } from "@/lib/db";
import { pageCtx } from "@/lib/page";
import { can } from "@/lib/permissions";
import { getTodayDoses, getWeeklyAdherence } from "@/lib/queries";
import { DOC_CATEGORIES, TIMELINE_TYPES, type DocCategory, type TimelineType } from "@/lib/constants";
import { age, fmtDate, fmtDateTime, initials } from "@/lib/utils";
import { Badge, buttonClass, Card, CardHeader, EmptyState } from "@/components/ui";
import { MedChecklist } from "@/components/med-checklist";

export default async function DashboardPage() {
  const { ctx } = await pageCtx();
  const pid = ctx.patientId;
  const records = can.viewRecords(ctx.access);
  const reminders = can.viewReminders(ctx.access);
  const edit = can.edit(ctx.access);
  const isOwner = ctx.access === "OWNER";

  const [profile, conditions, docs, docCount, nextAppt, doses, adherence, timeline, activity, members] = await Promise.all([
    db.userProfile.findUnique({ where: { userId: pid } }),
    records ? db.condition.findMany({ where: { userId: pid }, orderBy: { createdAt: "asc" } }) : [],
    records
      ? db.medicalDocument.findMany({ where: { userId: pid }, orderBy: { documentDate: "desc" }, take: 4, include: { explanation: { select: { id: true } } } })
      : [],
    records ? db.medicalDocument.count({ where: { userId: pid } }) : 0,
    reminders
      ? db.appointment.findFirst({ where: { userId: pid, status: "SCHEDULED", dateTime: { gte: new Date() } }, orderBy: { dateTime: "asc" } })
      : null,
    reminders ? getTodayDoses(pid) : [],
    reminders ? getWeeklyAdherence(pid) : [],
    records ? db.timelineEvent.findMany({ where: { userId: pid }, orderBy: { date: "desc" }, take: 5 }) : [],
    db.auditLog.findMany({ where: { patientId: pid }, orderBy: { createdAt: "desc" }, take: 6 }),
    db.careCircleMember.findMany({ where: { patientId: pid }, include: { caregiver: { select: { name: true } } } }),
  ]);
  const actorIds = [...new Set(activity.map((a) => a.actorId))];
  const actors = new Map((await db.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = ctx.user.name.split(" ")[0];
  const patientAge = age(profile?.dateOfBirth);
  const taken = doses.filter((d) => d.status === "TAKEN").length;
  const maxBar = Math.max(1, ...adherence.map((d) => d.taken + d.skipped));

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-dark via-brand to-[#1f6fb8] p-6 text-white shadow-lift sm:p-8">
        <div className="absolute -right-16 -top-20 size-72 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px]" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm text-teal-50/80">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              {greet}, {firstName}
            </h1>
            <p className="mt-1 text-sm text-teal-50/85">
              {isOwner ? "Here's your health at a glance." : `You're viewing ${ctx.patientName}'s care information.`}
            </p>
          </div>
          {edit && (
            <div className="flex flex-wrap gap-2">
              {[
                { href: "/records?upload=1", label: "Upload Report", icon: FileUp },
                { href: "/medications?add=1", label: "Add Medication", icon: Pill },
                { href: "/appointments?add=1", label: "Schedule", icon: CalendarPlus },
                { href: "/timeline", label: "Timeline", icon: History },
              ].map((q) => (
                <Link
                  key={q.href}
                  href={q.href}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-sm font-medium backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/20"
                >
                  <q.icon className="size-4" /> {q.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Doses today", value: reminders ? `${taken}/${doses.length}` : "—", icon: Pill, tone: "text-brand bg-brand-soft" },
          { label: "Medical records", value: records ? docCount : "—", icon: FileText, tone: "text-med bg-blue-50" },
          {
            label: "Next appointment",
            value: nextAppt ? new Date(nextAppt.dateTime).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "None",
            icon: CalendarClock,
            tone: "text-violet-600 bg-violet-50",
          },
          { label: "Care Circle", value: members.length, icon: HeartHandshake, tone: "text-rose-600 bg-rose-50" },
        ].map((s) => (
          <Card key={s.label} className="p-4 transition hover:-translate-y-0.5 hover:shadow-lift sm:p-5">
            <span className={`grid size-9 place-items-center rounded-xl ${s.tone}`}>
              <s.icon className="size-[18px]" />
            </span>
            <p className="mt-3 text-2xl font-semibold tracking-tight">{s.value}</p>
            <p className="text-xs text-muted">{s.label}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Medications */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Today's medication schedule"
            subtitle="Doses as prescribed by your doctor"
            icon={<Pill className="size-[18px]" />}
            action={
              <Link href="/medications" className="text-xs font-medium text-brand hover:underline">
                Manage
              </Link>
            }
          />
          {!reminders ? (
            <p className="px-5 pb-5 text-sm text-muted">Not shared with you.</p>
          ) : doses.length ? (
            <div className="pb-2">
              <MedChecklist doses={doses} canLog={reminders} />
            </div>
          ) : (
            <EmptyState
              icon={<Pill className="size-6" />}
              title="No medications scheduled today"
              body="Add medications exactly as prescribed to build your daily checklist."
              action={edit && <Link href="/medications?add=1" className={buttonClass("secondary")}><Plus className="size-4" /> Add medication</Link>}
            />
          )}
        </Card>

        {/* Profile */}
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-brand to-med text-base font-semibold text-white">
              {initials(ctx.patientName)}
            </span>
            <div>
              <p className="font-semibold">{ctx.patientName}</p>
              <p className="text-xs text-muted">
                {[patientAge !== null && `${patientAge} yrs`, profile?.gender, profile?.bloodGroup && `Blood ${profile.bloodGroup}`].filter(Boolean).join(" · ") || "Profile incomplete"}
              </p>
            </div>
          </div>
          <div className="mt-5 space-y-4 text-sm">
            <div>
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">Documented conditions</p>
              <div className="flex flex-wrap gap-1.5">
                {conditions.length ? conditions.map((c) => <Badge key={c.id} tone="teal">{c.name}</Badge>) : <span className="text-muted">None recorded</span>}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">Allergies</p>
              {profile?.allergies ? (
                <p className="flex items-start gap-1.5 text-red-700">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> {profile.allergies}
                </p>
              ) : (
                <p className="text-muted">None recorded</p>
              )}
            </div>
            {profile?.emergencyName && (
              <div>
                <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">Emergency contact</p>
                <p>
                  {profile.emergencyName} <span className="text-muted">({profile.emergencyRelation ?? "contact"})</span>
                </p>
                <p className="text-muted">{profile.emergencyPhone}</p>
              </div>
            )}
          </div>
        </Card>

        {/* Next appointment */}
        <Card>
          <CardHeader title="Next appointment" icon={<Stethoscope className="size-[18px]" />} />
          {nextAppt ? (
            <div className="px-5 pb-5">
              <div className="rounded-xl border border-violet-100 bg-violet-50/50 p-4">
                <p className="font-semibold">{nextAppt.doctor}</p>
                <p className="text-sm text-muted">{nextAppt.purpose}</p>
                <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-violet-700">
                  <CalendarClock className="size-4" /> {fmtDateTime(nextAppt.dateTime)}
                </p>
                {nextAppt.hospital && (
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                    <MapPin className="size-4" /> {nextAppt.hospital}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <EmptyState icon={<CalendarClock className="size-6" />} title="No upcoming appointments" body={reminders ? "Schedule your next visit to get reminders." : "Not shared with you."} />
          )}
        </Card>

        {/* Adherence chart */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold">Medication log · 7 days</h2>
              <p className="text-xs text-muted">Doses marked taken vs skipped</p>
            </div>
            <Activity className="size-5 text-brand" />
          </div>
          <div className="mt-6 flex h-32 items-end gap-2">
            {adherence.map((d) => (
              <div key={d.key} className="flex flex-1 flex-col items-center gap-1.5">
                <div className="flex w-full flex-1 flex-col justify-end gap-0.5">
                  {d.skipped > 0 && <div className="w-full rounded-t-md bg-amber-300" style={{ height: `${(d.skipped / maxBar) * 100}%` }} title={`${d.skipped} skipped`} />}
                  <div
                    className={`w-full bg-gradient-to-t from-brand to-teal-400 ${d.skipped ? "" : "rounded-t-md"} rounded-b-md`}
                    style={{ height: `${(d.taken / maxBar) * 100}%`, minHeight: d.taken ? 4 : 2, opacity: d.taken ? 1 : 0.15 }}
                    title={`${d.taken} taken`}
                  />
                </div>
                <span className="text-[10px] text-muted">{d.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-brand" /> Taken</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-amber-300" /> Skipped</span>
          </div>
        </Card>

        {/* Care circle activity */}
        <Card>
          <CardHeader
            title="Care Circle activity"
            icon={<HeartHandshake className="size-[18px]" />}
            action={<Link href="/care-circle" className="text-xs font-medium text-brand hover:underline">View</Link>}
          />
          {activity.length ? (
            <ul className="space-y-3 px-5 pb-5">
              {activity.map((a) => (
                <li key={a.id} className="flex gap-3 text-sm">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand" />
                  <div className="min-w-0">
                    <p className="truncate">
                      <span className="font-medium">{actors.get(a.actorId) ?? "Someone"}</span>{" "}
                      <span className="text-muted">{a.action.toLowerCase().replaceAll("_", " ")}</span>
                    </p>
                    <p className="text-xs text-slate-400">{fmtDateTime(a.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<HeartHandshake className="size-6" />} title="No activity yet" body="Actions by you and your caregivers will appear here." />
          )}
        </Card>

        {/* Recent reports */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Recent medical reports"
            icon={<FileText className="size-[18px]" />}
            action={<Link href="/records" className="text-xs font-medium text-brand hover:underline">All records</Link>}
          />
          {!records ? (
            <p className="px-5 pb-5 text-sm text-muted">Not shared with you.</p>
          ) : docs.length ? (
            <ul className="divide-y divide-slate-100">
              {docs.map((d) => (
                <li key={d.id}>
                  <Link href={`/records/${d.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-slate-50">
                    <span className="grid size-9 place-items-center rounded-xl bg-blue-50 text-med">
                      <FileText className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{d.title}</p>
                      <p className="truncate text-xs text-muted">
                        {DOC_CATEGORIES[d.category as DocCategory]} · {d.facility ?? "—"} · {fmtDate(d.documentDate)}
                      </p>
                    </div>
                    {d.explanation ? <Badge tone="teal"><Sparkles className="size-3" /> Explained</Badge> : <Badge>Not explained</Badge>}
                    <ArrowRight className="size-4 text-slate-300" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<FileUp className="size-6" />}
              title="No reports yet"
              body="Upload a lab report or prescription and get a simple-language explanation."
              action={edit && <Link href="/records?upload=1" className={buttonClass("secondary")}><FileUp className="size-4" /> Upload report</Link>}
            />
          )}
        </Card>

        {/* Timeline preview */}
        <Card>
          <CardHeader
            title="Health timeline"
            icon={<History className="size-[18px]" />}
            action={<Link href="/timeline" className="text-xs font-medium text-brand hover:underline">Open</Link>}
          />
          {timeline.length ? (
            <ol className="relative mx-5 mb-5 border-l border-slate-200">
              {timeline.map((t) => (
                <li key={t.id} className="mb-4 ml-4 last:mb-0">
                  <span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full border-2 border-white bg-brand ring-1 ring-brand/30" />
                  <p className="text-xs text-muted">{fmtDate(t.date)} · {TIMELINE_TYPES[t.type as TimelineType]}</p>
                  <p className="text-sm font-medium">{t.title}</p>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState icon={<History className="size-6" />} title="Timeline is empty" body="Reports, appointments and medications appear here automatically." />
          )}
        </Card>
      </div>
    </div>
  );
}
