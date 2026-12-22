import { Plus, Trash2, UserRound, Activity } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, CardHeader, Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { ActionButton, ActionForm, FormModal, SubmitButton } from "@/components/client";
import { addCondition, deleteCondition, updateProfile } from "@/app/actions/data";
import { fmtDate } from "@/lib/utils";

export default async function SettingsPage() {
  const user = await requireUser();
  const [profile, conditions] = await Promise.all([
    db.userProfile.findUnique({ where: { userId: user.id } }),
    user.role === "PATIENT" ? db.condition.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }) : [],
  ]);
  const dob = profile?.dateOfBirth?.toISOString().slice(0, 10) ?? "";

  return (
    <>
      <PageHeader title="Settings" description="Manage your profile and documented health information." />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader title="Profile" subtitle={user.email} icon={<UserRound className="size-[18px]" />} />
          <ActionForm action={updateProfile} resetOnSuccess={false} className="space-y-4 px-5 pb-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="s-name"><Input id="s-name" name="name" required defaultValue={user.name} /></Field>
              <Field label="Date of birth" htmlFor="s-dob"><Input id="s-dob" name="dateOfBirth" type="date" defaultValue={dob} max={new Date().toISOString().slice(0, 10)} /></Field>
              <Field label="Gender (optional)" htmlFor="s-g">
                <Select id="s-g" name="gender" defaultValue={profile?.gender ?? ""}>
                  <option value="">Prefer not to say</option>
                  {["Female", "Male", "Non-binary", "Other"].map((g) => <option key={g}>{g}</option>)}
                </Select>
              </Field>
              <Field label="Blood group (optional)" htmlFor="s-bg">
                <Select id="s-bg" name="bloodGroup" defaultValue={profile?.bloodGroup ?? ""}>
                  <option value="">Unknown</option>
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => <option key={b}>{b}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Allergies" htmlFor="s-al"><Textarea id="s-al" name="allergies" defaultValue={profile?.allergies ?? ""} /></Field>
            <p className="pt-2 text-sm font-semibold">Emergency contact</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Name" htmlFor="s-en"><Input id="s-en" name="emergencyName" defaultValue={profile?.emergencyName ?? ""} /></Field>
              <Field label="Phone" htmlFor="s-ep"><Input id="s-ep" name="emergencyPhone" type="tel" defaultValue={profile?.emergencyPhone ?? ""} /></Field>
              <Field label="Relationship" htmlFor="s-er"><Input id="s-er" name="emergencyRelation" defaultValue={profile?.emergencyRelation ?? ""} /></Field>
            </div>
            <div className="flex justify-end"><SubmitButton>Save changes</SubmitButton></div>
          </ActionForm>
        </Card>

        {user.role === "PATIENT" && (
          <Card className="h-fit lg:col-span-2">
            <CardHeader
              title="Documented conditions"
              subtitle="Only conditions documented by a doctor"
              icon={<Activity className="size-[18px]" />}
              action={
                <FormModal trigger={<Plus className="size-4" />} triggerVariant="secondary" triggerClassName="h-8 px-2.5" title="Add documented condition" action={addCondition} submitLabel="Add">
                  <Field label="Condition" htmlFor="c-n"><Input id="c-n" name="name" required placeholder="e.g. Hypertension" /></Field>
                  <Field label="Notes (optional)" htmlFor="c-no"><Textarea id="c-no" name="notes" /></Field>
                </FormModal>
              }
            />
            {conditions.length ? (
              <ul className="divide-y divide-slate-100">
                {conditions.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="flex-1">
                      <p className="text-sm font-medium">{c.name}</p>
                      <p className="text-xs text-muted">{c.notes ?? `Added ${fmtDate(c.createdAt)}`}</p>
                    </div>
                    <ActionButton action={deleteCondition.bind(null, c.id)} variant="ghost" className="px-2 text-danger" title="Remove condition" confirm={{ title: `Remove ${c.name}?`, body: "This removes it from your profile.", cta: "Remove" }}>
                      <Trash2 className="size-4" />
                    </ActionButton>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 pb-5 text-sm text-muted">No conditions recorded.</p>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
