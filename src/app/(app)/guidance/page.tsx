import { Activity, Apple, BookOpenText, Eye, GraduationCap, Stethoscope } from "lucide-react";
import { db } from "@/lib/db";
import { pageCtx } from "@/lib/page";
import { can } from "@/lib/permissions";
import { GUIDANCE } from "@/lib/guidance";
import { Badge, Card, PageHeader } from "@/components/ui";

const SECTION_ICONS = [Apple, Activity, Stethoscope, Eye];

export default async function GuidancePage() {
  const { ctx } = await pageCtx();
  const conditions = can.viewRecords(ctx.access)
    ? await db.condition.findMany({ where: { userId: ctx.patientId }, select: { name: true } })
    : [];
  const relevant = new Set(GUIDANCE.filter((g) => conditions.some((c) => g.match.test(c.name))).map((g) => g.key));
  const ordered = [...GUIDANCE].sort((a, b) => Number(relevant.has(b.key)) - Number(relevant.has(a.key)));

  return (
    <>
      <PageHeader title="Health guidance" description="General educational content about common long-term conditions." />
      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        <GraduationCap className="mt-0.5 size-5 shrink-0" />
        <p>
          <b>Educational Content.</b> This information is general and not personalized. It is not a diagnosis, prescription or treatment plan.
          Always follow the advice of your own doctor.
        </p>
      </div>
      <div className="space-y-6">
        {ordered.map((g) => (
          <Card key={g.key} className="p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand"><BookOpenText className="size-5" /></span>
              <h2 className="text-lg font-semibold">{g.name}</h2>
              <Badge tone="blue">Educational Content</Badge>
              {relevant.has(g.key) && <Badge tone="teal">Matches a documented condition</Badge>}
            </div>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-700">{g.intro}</p>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {g.sections.map((s, i) => {
                const Icon = SECTION_ICONS[i] ?? BookOpenText;
                return (
                  <div key={s.title} className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
                    <h3 className="flex items-center gap-2 text-sm font-semibold"><Icon className="size-4 text-brand" /> {s.title}</h3>
                    <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-slate-700">
                      {s.points.map((p) => <li key={p}>{p}</li>)}
                    </ul>
                  </div>
                );
              })}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
