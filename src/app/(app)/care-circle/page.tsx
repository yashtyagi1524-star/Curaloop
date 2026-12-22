import { Check, HeartHandshake, MailPlus, ScrollText, ShieldCheck, UserMinus, X } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getContext } from "@/lib/permissions";
import { PERMISSIONS, type Permission } from "@/lib/constants";
import { fmtDate, fmtDateTime, initials } from "@/lib/utils";
import { Badge, Card, CardHeader, EmptyState, Field, Input, PageHeader, Select } from "@/components/ui";
import { ActionButton, FormModal } from "@/components/client";
import { cancelInvitation, inviteCaregiver, respondInvitation, revokeMember } from "@/app/actions/data";
import { PermissionSelect } from "./permission-select";

const PERM_DESC: Record<Permission, string> = {
  VIEW_RECORDS: "Can view records, explanations, timeline and conditions.",
  VIEW_REMINDERS: "Can view medications and appointments and tick the daily checklist.",
  FULL_ACCESS: "Can view and manage records, medications and appointments.",
};

export default async function CareCirclePage() {
  const user = await requireUser();
  const invitations = await db.careCircleInvitation.findMany({
    where: { email: user.email, status: "PENDING" },
    include: { patient: { select: { name: true } } },
  });

  const invitationCards = invitations.length > 0 && (
    <Card className="mb-6 border-teal-200">
      <CardHeader title="Invitations for you" icon={<MailPlus className="size-[18px]" />} />
      <ul className="divide-y divide-slate-100">
        {invitations.map((i) => (
          <li key={i.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex-1">
              <p className="font-medium">{i.patient.name} invited you to their Care Circle</p>
              <p className="text-sm text-muted">Access: {PERMISSIONS[i.permission as Permission]} · sent {fmtDate(i.createdAt)}</p>
              {user.role !== "CAREGIVER" && <p className="text-xs text-warn">Sign up with a caregiver account to accept.</p>}
            </div>
            <div className="flex gap-2">
              <ActionButton action={respondInvitation.bind(null, i.id, false)} variant="outline"><X className="size-4" /> Decline</ActionButton>
              {user.role === "CAREGIVER" && (
                <ActionButton action={respondInvitation.bind(null, i.id, true)} variant="primary"><Check className="size-4" /> Accept</ActionButton>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );

  // ── Caregiver view ──
  if (user.role === "CAREGIVER") {
    const caring = await db.careCircleMember.findMany({
      where: { caregiverId: user.id },
      include: { patient: { select: { name: true } } },
    });
    const ctx = await getContext();
    return (
      <>
        <PageHeader title="Care Circle" description="People who have shared their health information with you." />
        {invitationCards}
        <Card>
          <CardHeader title="You're caring for" icon={<HeartHandshake className="size-[18px]" />} />
          {caring.length ? (
            <ul className="divide-y divide-slate-100">
              {caring.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-4">
                  <span className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-brand to-med text-sm font-semibold text-white">{initials(c.patient.name)}</span>
                  <div className="flex-1">
                    <p className="font-medium">{c.patient.name} {ctx?.patientId === c.patientId && <Badge tone="teal">Active</Badge>}</p>
                    <p className="text-sm text-muted">{PERMISSIONS[c.permission as Permission]} — {PERM_DESC[c.permission as Permission]}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<HeartHandshake className="size-6" />}
              title="No one has shared access yet"
              body={`Ask the patient to invite ${user.email} from their Care Circle page. Invitations will appear here.`}
            />
          )}
        </Card>
      </>
    );
  }

  // ── Patient view ──
  const [members, pending, logs] = await Promise.all([
    db.careCircleMember.findMany({ where: { patientId: user.id }, include: { caregiver: { select: { name: true, email: true } } } }),
    db.careCircleInvitation.findMany({ where: { patientId: user.id, status: "PENDING" }, orderBy: { createdAt: "desc" } }),
    db.auditLog.findMany({ where: { patientId: user.id }, orderBy: { createdAt: "desc" }, take: 15 }),
  ]);
  const actors = new Map(
    (await db.user.findMany({ where: { id: { in: [...new Set(logs.map((l) => l.actorId))] } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]),
  );

  return (
    <>
      <PageHeader
        title="Care Circle"
        description="Invite family caregivers and control exactly what they can see."
        action={
          <FormModal trigger={<><MailPlus className="size-4" /> Invite caregiver</>} title="Invite a caregiver" action={inviteCaregiver} submitLabel="Send invitation">
            <Field label="Caregiver email" htmlFor="i-email" hint="They'll see the invitation when they sign in with a caregiver account using this email.">
              <Input id="i-email" name="email" type="email" required />
            </Field>
            <Field label="Relationship" htmlFor="i-rel"><Input id="i-rel" name="relation" placeholder="e.g. Daughter" /></Field>
            <Field label="Permission" htmlFor="i-perm">
              <Select id="i-perm" name="permission" defaultValue="VIEW_REMINDERS">
                {Object.entries(PERMISSIONS).map(([k, v]) => <option key={k} value={k}>{v} — {PERM_DESC[k as Permission]}</option>)}
              </Select>
            </Field>
          </FormModal>
        }
      />
      {invitationCards}
      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-teal-200 bg-brand-soft p-4 text-sm text-brand-dark">
        <ShieldCheck className="mt-0.5 size-5 shrink-0" />
        <p>You are always in control. Permissions are checked on the server for every request, and revoking access takes effect immediately.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card>
            <CardHeader title="Members" subtitle={`${members.length} caregiver${members.length === 1 ? "" : "s"}`} icon={<HeartHandshake className="size-[18px]" />} />
            {members.length ? (
              <ul className="divide-y divide-slate-100">
                {members.map((m) => (
                  <li key={m.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                    <div className="flex flex-1 items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-rose-400 to-orange-300 text-sm font-semibold text-white">{initials(m.caregiver.name)}</span>
                      <div className="min-w-0">
                        <p className="font-medium">{m.caregiver.name} {m.relation && <span className="text-sm font-normal text-muted">· {m.relation}</span>}</p>
                        <p className="truncate text-sm text-muted">{m.caregiver.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <PermissionSelect memberId={m.id} value={m.permission} />
                      <ActionButton
                        action={revokeMember.bind(null, m.id)}
                        variant="ghost"
                        className="px-2.5 text-danger"
                        title="Revoke access"
                        confirm={{ title: `Revoke ${m.caregiver.name}'s access?`, body: "They will immediately lose access to all of your information.", cta: "Revoke access" }}
                      >
                        <UserMinus className="size-4" />
                      </ActionButton>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={<HeartHandshake className="size-6" />} title="Your Care Circle is empty" body="Invite a family member to help with reminders or keep track of your records." />
            )}
          </Card>

          {pending.length > 0 && (
            <Card>
              <CardHeader title="Pending invitations" />
              <ul className="divide-y divide-slate-100">
                {pending.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="flex-1">
                      <p className="text-sm font-medium">{p.email}</p>
                      <p className="text-xs text-muted">{PERMISSIONS[p.permission as Permission]} · sent {fmtDate(p.createdAt)}</p>
                    </div>
                    <Badge tone="amber">Pending</Badge>
                    <ActionButton action={cancelInvitation.bind(null, p.id)} variant="ghost" className="h-8 px-2 text-xs">Cancel</ActionButton>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <Card className="h-fit lg:col-span-2">
          <CardHeader title="Access & sharing log" subtitle="Audit trail of activity on your data" icon={<ScrollText className="size-[18px]" />} />
          {logs.length ? (
            <ul className="space-y-0.5 px-3 pb-4">
              {logs.map((l) => (
                <li key={l.id} className="rounded-lg px-2 py-2 text-sm hover:bg-slate-50">
                  <p>
                    <span className="font-medium">{l.actorId === user.id ? "You" : actors.get(l.actorId) ?? "Unknown"}</span>{" "}
                    <span className="text-muted">{l.action.toLowerCase().replaceAll("_", " ")}</span>
                  </p>
                  <p className="text-xs text-slate-400">{fmtDateTime(l.createdAt)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 pb-5 text-sm text-muted">No activity yet.</p>
          )}
        </Card>
      </div>
    </>
  );
}
