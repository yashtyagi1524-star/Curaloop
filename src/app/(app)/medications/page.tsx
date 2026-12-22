import { Moon, Pencil, Pill, Plus, Sun, Trash2, UserRound } from "lucide-react";
import { db } from "@/lib/db";
import { pageCtx } from "@/lib/page";
import { can } from "@/lib/permissions";
import { getTodayDoses } from "@/lib/queries";
import { fmtDate } from "@/lib/utils";
import { Badge, Card, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { ActionButton, FormModal } from "@/components/client";
import { MedChecklist } from "@/components/med-checklist";
import { NoAccess } from "@/components/no-access";
import { createMedication, deleteMedication, updateMedication } from "@/app/actions/data";
import { MedFields } from "./fields";

export default async function MedicationsPage({ searchParams }: { searchParams: Promise<{ add?: string }> }) {
  const { ctx, allowed } = await pageCtx(can.viewReminders);
  const { add } = await searchParams;
  const edit = can.edit(ctx.access);
  const header = (
    <PageHeader
      title="Medications"
      description="Track medicines exactly as prescribed. CuraLoop never recommends or changes doses."
      action={
        edit && (
          <FormModal defaultOpen={add === "1"} trigger={<><Plus className="size-4" /> Add medication</>} title="Add medication" action={createMedication} submitLabel="Add medication">
            <MedFields />
          </FormModal>
        )
      }
    />
  );
  if (!allowed) return <>{header}<NoAccess what="medication reminders" /></>;

  const [doses, meds, history] = await Promise.all([
    getTodayDoses(ctx.patientId),
    db.medication.findMany({ where: { userId: ctx.patientId }, orderBy: [{ active: "desc" }, { name: "asc" }] }),
    db.medicationLog.findMany({
      where: { medication: { userId: ctx.patientId } },
      include: { medication: { select: { name: true } } },
      orderBy: [{ date: "desc" }, { updatedAt: "desc" }],
      take: 20,
    }),
  ]);

  return (
    <>
      {header}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card>
            <CardHeader title="Today's checklist" subtitle={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} icon={<Pill className="size-[18px]" />} />
            {doses.length ? (
              <div className="pb-2"><MedChecklist doses={doses} canLog /></div>
            ) : (
              <EmptyState icon={<Pill className="size-6" />} title="Nothing scheduled today" body="Active medications with a morning or evening time will appear here." />
            )}
          </Card>

          <Card>
            <CardHeader title="All medications" subtitle={`${meds.filter((m) => m.active).length} active`} />
            {meds.length === 0 ? (
              <EmptyState icon={<Pill className="size-6" />} title="No medications yet" body="Add a medication from your prescription to start your daily checklist." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {meds.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                    <span className={`grid size-10 place-items-center rounded-xl ${m.active ? "bg-brand-soft text-brand" : "bg-slate-100 text-slate-400"}`}>
                      <Pill className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{m.name}</p>
                        {m.active ? <Badge tone="green">Active</Badge> : <Badge>Inactive</Badge>}
                      </div>
                      <p className="text-sm text-muted">{m.dosage}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                        {m.morning && <span className="flex items-center gap-1"><Sun className="size-3.5 text-amber-500" /> Morning</span>}
                        {m.evening && <span className="flex items-center gap-1"><Moon className="size-3.5 text-indigo-500" /> Evening</span>}
                        <span>{fmtDate(m.startDate)} → {m.endDate ? fmtDate(m.endDate) : "ongoing"}</span>
                        {m.doctor && <span className="flex items-center gap-1"><UserRound className="size-3.5" /> {m.doctor}</span>}
                      </div>
                    </div>
                    {edit && (
                      <div className="flex gap-1">
                        <FormModal
                          trigger={<Pencil className="size-4" />}
                          triggerVariant="ghost"
                          triggerClassName="px-2.5"
                          title={`Edit ${m.name}`}
                          action={updateMedication.bind(null, m.id)}
                        >
                          <MedFields med={{ ...m, startDate: m.startDate.toISOString(), endDate: m.endDate?.toISOString() ?? null }} />
                        </FormModal>
                        <ActionButton
                          action={deleteMedication.bind(null, m.id)}
                          variant="ghost"
                          className="px-2.5 text-danger"
                          title="Delete medication"
                          confirm={{ title: `Delete ${m.name}?`, body: "This removes the medication and its history. To keep history, mark it inactive instead." }}
                        >
                          <Trash2 className="size-4" />
                        </ActionButton>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="h-fit lg:col-span-2">
          <CardHeader title="Recent history" subtitle="Last 20 logged doses" />
          {history.length ? (
            <ul className="space-y-0.5 px-3 pb-4">
              {history.map((h) => (
                <li key={h.id} className="flex items-center justify-between rounded-lg px-2 py-2 text-sm hover:bg-slate-50">
                  <div>
                    <p className="font-medium">{h.medication.name}</p>
                    <p className="text-xs text-muted">{fmtDate(h.date)} · {h.slot === "MORNING" ? "Morning" : "Evening"}</p>
                  </div>
                  <Badge tone={h.status === "TAKEN" ? "green" : "amber"}>{h.status === "TAKEN" ? "Taken" : "Skipped"}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 pb-5 text-sm text-muted">No doses logged yet.</p>
          )}
        </Card>
      </div>
    </>
  );
}
