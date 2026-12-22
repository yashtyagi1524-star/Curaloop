import Link from "next/link";
import { CalendarClock, FileText, FlaskConical, History, Pill, ScrollText, Search, Sparkles } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { pageCtx } from "@/lib/page";
import { can } from "@/lib/permissions";
import { TIMELINE_TYPES, type TimelineType } from "@/lib/constants";
import { fmtDate } from "@/lib/utils";
import { buttonClass, Card, EmptyState, Input, PageHeader, Select } from "@/components/ui";
import { NoAccess } from "@/components/no-access";

const ICONS: Record<string, { icon: typeof FileText; cls: string }> = {
  DOCUMENT: { icon: FileText, cls: "bg-blue-50 text-med" },
  LAB_TEST: { icon: FlaskConical, cls: "bg-brand-soft text-brand" },
  PRESCRIPTION: { icon: ScrollText, cls: "bg-rose-50 text-rose-600" },
  APPOINTMENT: { icon: CalendarClock, cls: "bg-violet-50 text-violet-600" },
  MEDICATION: { icon: Pill, cls: "bg-amber-50 text-amber-600" },
  OTHER: { icon: History, cls: "bg-slate-100 text-slate-600" },
};

export default async function TimelinePage({ searchParams }: { searchParams: Promise<{ q?: string; type?: string; year?: string }> }) {
  const { ctx, allowed } = await pageCtx(can.viewRecords);
  const header = <PageHeader title="Medical timeline" description="Every report, test, prescription and visit — in one chronological story." />;
  if (!allowed) return <>{header}<NoAccess what="medical records" /></>;
  const sp = await searchParams;

  const where: Prisma.TimelineEventWhereInput = { userId: ctx.patientId };
  if (sp.type && sp.type in TIMELINE_TYPES) where.type = sp.type;
  if (sp.q) where.OR = [{ title: { contains: sp.q } }, { detail: { contains: sp.q } }];
  const year = Number(sp.year);
  if (year > 1900 && year < 3000) where.date = { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) };

  const [events, allDates] = await Promise.all([
    db.timelineEvent.findMany({ where, orderBy: { date: "desc" } }),
    db.timelineEvent.findMany({ where: { userId: ctx.patientId }, select: { date: true } }),
  ]);
  const years = [...new Set(allDates.map((d) => d.date.getFullYear()))].sort((a, b) => b - a);
  const docIds = events.map((e) => e.documentId).filter(Boolean) as string[];
  const explained = new Set(
    (await db.aIExplanation.findMany({ where: { documentId: { in: docIds }, document: { userId: ctx.patientId } }, select: { documentId: true } })).map((e) => e.documentId),
  );

  // Group by year
  const groups = new Map<number, typeof events>();
  for (const e of events) {
    const y = e.date.getFullYear();
    groups.set(y, [...(groups.get(y) ?? []), e]);
  }
  const filtered = !!(sp.q || sp.type || sp.year);

  return (
    <>
      {header}
      <Card className="mb-6 p-4">
        <form className="grid gap-3 sm:grid-cols-[1fr_180px_140px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input name="q" defaultValue={sp.q} placeholder="Search events…" className="pl-9" aria-label="Search events" />
          </div>
          <Select name="type" defaultValue={sp.type ?? ""} aria-label="Event type">
            <option value="">All event types</option>
            {Object.entries(TIMELINE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Select name="year" defaultValue={sp.year ?? ""} aria-label="Year">
            <option value="">All years</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </Select>
          <div className="flex gap-2">
            <button className={buttonClass("primary", "flex-1")}>Apply</button>
            {filtered && <Link href="/timeline" className={buttonClass("ghost")}>Clear</Link>}
          </div>
        </form>
      </Card>

      {events.length === 0 ? (
        <Card><EmptyState icon={<History className="size-6" />} title={filtered ? "No events match" : "Your timeline is empty"} body="Uploading records, scheduling appointments and adding medications builds your timeline automatically." /></Card>
      ) : (
        <div className="space-y-8">
          {[...groups.entries()].map(([y, evs]) => (
            <section key={y}>
              <h2 className="mb-4 text-sm font-semibold text-muted">{y}</h2>
              <ol className="relative space-y-4 border-l-2 border-slate-200 pl-6 sm:ml-3">
                {evs.map((e) => {
                  const I = ICONS[e.type] ?? ICONS.OTHER!;
                  const Icon = I.icon;
                  return (
                    <li key={e.id} className="relative">
                      <span className={`absolute -left-[42px] grid size-8 place-items-center rounded-full ring-4 ring-canvas ${I.cls}`}><Icon className="size-4" /></span>
                      <Card className="p-4 transition hover:shadow-lift">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-medium text-muted">{fmtDate(e.date)} · {TIMELINE_TYPES[e.type as TimelineType]}</p>
                          {e.documentId && (
                            <Link href={`/records/${e.documentId}`} className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline">
                              {explained.has(e.documentId) ? <><Sparkles className="size-3" /> View explanation</> : "View document"}
                            </Link>
                          )}
                        </div>
                        <p className="mt-1 font-medium">{e.title}</p>
                        {e.detail && <p className="text-sm text-muted">{e.detail}</p>}
                      </Card>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
