import { CalendarCheck, CalendarClock, CalendarX, MapPin, Pencil, Plus, Stethoscope, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { pageCtx } from "@/lib/page";
import { can } from "@/lib/permissions";
import { fmtDateTime } from "@/lib/utils";
import { Badge, Card, EmptyState, Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { ActionButton, FormModal } from "@/components/client";
import { NoAccess } from "@/components/no-access";
import { createAppointment, deleteAppointment, setAppointmentStatus, updateAppointment } from "@/app/actions/data";

type A = { doctor: string; hospital: string | null; dateTime: Date; purpose: string; notes: string | null; status: string };

function localInput(d: Date) {
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
}

function ApptFields({ a }: { a?: A }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Doctor" htmlFor="a-doc"><Input id="a-doc" name="doctor" required defaultValue={a?.doctor} placeholder="Dr. …" /></Field>
        <Field label="Hospital / clinic" htmlFor="a-hos"><Input id="a-hos" name="hospital" defaultValue={a?.hospital ?? ""} /></Field>
      </div>
      <Field label="Date & time" htmlFor="a-dt">
        <Input id="a-dt" name="dateTime" type="datetime-local" required defaultValue={a ? localInput(a.dateTime) : undefined} min={a ? undefined : localInput(new Date())} />
      </Field>
      <Field label="Purpose" htmlFor="a-p"><Input id="a-p" name="purpose" required defaultValue={a?.purpose} placeholder="e.g. Quarterly diabetes review" /></Field>
      <Field label="Notes" htmlFor="a-n"><Textarea id="a-n" name="notes" defaultValue={a?.notes ?? ""} placeholder="Questions to ask, documents to bring…" /></Field>
      {a && (
        <Field label="Status" htmlFor="a-s">
          <Select id="a-s" name="status" defaultValue={a.status}>
            <option value="SCHEDULED">Scheduled</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </Select>
        </Field>
      )}
    </>
  );
}

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<{ add?: string }> }) {
  const { ctx, allowed } = await pageCtx(can.viewReminders);
  const { add } = await searchParams;
  const edit = can.edit(ctx.access);
  const header = (
    <PageHeader
      title="Appointments"
      description="Upcoming visits, reminders and past consultations."
      action={edit && (
        <FormModal defaultOpen={add === "1"} trigger={<><Plus className="size-4" /> Schedule appointment</>} title="Schedule appointment" action={createAppointment} submitLabel="Schedule">
          <ApptFields />
        </FormModal>
      )}
    />
  );
  if (!allowed) return <>{header}<NoAccess what="appointments" /></>;

  const all = await db.appointment.findMany({ where: { userId: ctx.patientId }, orderBy: { dateTime: "asc" } });
  const now = new Date();
  const upcoming = all.filter((a) => a.status === "SCHEDULED" && a.dateTime >= now);
  const past = all.filter((a) => !(a.status === "SCHEDULED" && a.dateTime >= now)).reverse();

  const row = (a: (typeof all)[number], isUpcoming: boolean) => {
    const overdue = a.status === "SCHEDULED" && a.dateTime < now;
    const soon = isUpcoming && a.dateTime.getTime() - now.getTime() < 86400000 * 2;
    return (
      <li key={a.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
        <div className={`flex w-16 shrink-0 flex-col items-center rounded-xl border py-2 ${isUpcoming ? "border-violet-200 bg-violet-50 text-violet-700" : "border-slate-200 bg-slate-50 text-slate-500"}`}>
          <span className="text-[10px] font-semibold uppercase">{a.dateTime.toLocaleDateString("en-IN", { month: "short" })}</span>
          <span className="text-xl font-semibold leading-none">{a.dateTime.getDate()}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium">{a.doctor}</p>
            {a.status === "COMPLETED" && <Badge tone="green">Completed</Badge>}
            {a.status === "CANCELLED" && <Badge tone="red">Cancelled</Badge>}
            {overdue && <Badge tone="amber">Past · update status</Badge>}
            {isUpcoming && <Badge tone={soon ? "amber" : "blue"}>{soon ? "Soon" : "Scheduled"}</Badge>}
          </div>
          <p className="text-sm text-slate-700">{a.purpose}</p>
          <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
            <span className="flex items-center gap-1"><CalendarClock className="size-3.5" /> {fmtDateTime(a.dateTime)}</span>
            {a.hospital && <span className="flex items-center gap-1"><MapPin className="size-3.5" /> {a.hospital}</span>}
          </div>
          {a.notes && <p className="mt-1.5 text-xs text-muted">📝 {a.notes}</p>}
        </div>
        {edit && (
          <div className="flex gap-1">
            {a.status === "SCHEDULED" && (
              <>
                <ActionButton action={setAppointmentStatus.bind(null, a.id, "COMPLETED")} variant="ghost" className="px-2.5 text-ok" title="Mark completed"><CalendarCheck className="size-4" /></ActionButton>
                <ActionButton action={setAppointmentStatus.bind(null, a.id, "CANCELLED")} variant="ghost" className="px-2.5 text-warn" title="Cancel appointment"><CalendarX className="size-4" /></ActionButton>
              </>
            )}
            <FormModal trigger={<Pencil className="size-4" />} triggerVariant="ghost" triggerClassName="px-2.5" title="Edit appointment" action={updateAppointment.bind(null, a.id)}>
              <ApptFields a={a} />
            </FormModal>
            <ActionButton action={deleteAppointment.bind(null, a.id)} variant="ghost" className="px-2.5 text-danger" title="Delete appointment" confirm={{ title: "Delete this appointment?", body: "It will be removed from your appointments and timeline." }}>
              <Trash2 className="size-4" />
            </ActionButton>
          </div>
        )}
      </li>
    );
  };

  return (
    <>
      {header}
      <div className="space-y-6">
        <Card>
          <div className="flex items-center gap-2 px-5 pt-5 pb-2"><h2 className="font-semibold">Upcoming</h2><Badge tone="blue">{upcoming.length}</Badge></div>
          {upcoming.length ? <ul className="divide-y divide-slate-100">{upcoming.map((a) => row(a, true))}</ul> : (
            <EmptyState icon={<Stethoscope className="size-6" />} title="No upcoming appointments" body="Schedule a visit to receive reminders the day before." />
          )}
        </Card>
        <Card>
          <div className="flex items-center gap-2 px-5 pt-5 pb-2"><h2 className="font-semibold">Past & completed</h2><Badge>{past.length}</Badge></div>
          {past.length ? <ul className="divide-y divide-slate-100">{past.map((a) => row(a, false))}</ul> : <p className="px-5 pb-5 text-sm text-muted">No past appointments.</p>}
        </Card>
      </div>
    </>
  );
}
