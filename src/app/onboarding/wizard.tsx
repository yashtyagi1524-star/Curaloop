"use client";
import * as React from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { onboardingAction } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/client";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { cn } from "@/lib/utils";

const STEPS = ["About you", "Health details", "Emergency contact"];

export function OnboardingWizard({ defaultName }: { defaultName: string }) {
  const [step, setStep] = React.useState(0);
  const formRef = React.useRef<HTMLDivElement>(null);

  const next = () => {
    // validate visible required fields before moving on
    const inputs = formRef.current?.querySelectorAll<HTMLInputElement>(`[data-step="${step}"] input[required]`);
    for (const i of inputs ?? []) if (!i.reportValidity()) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  return (
    <Card className="mt-8 p-6 sm:p-8">
      <ol className="mb-8 flex items-center gap-2">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold transition",
                i < step ? "bg-brand text-white" : i === step ? "bg-brand-soft text-brand ring-2 ring-brand" : "bg-slate-100 text-muted",
              )}
            >
              {i < step ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span className={cn("hidden text-sm sm:block", i === step ? "font-medium text-ink" : "text-muted")}>{s}</span>
            {i < STEPS.length - 1 && <span className={cn("h-px flex-1", i < step ? "bg-brand" : "bg-slate-200")} />}
          </li>
        ))}
      </ol>

      <ActionForm action={onboardingAction} resetOnSuccess={false}>
        <div ref={formRef}>
          <div data-step="0" className={cn("space-y-4", step !== 0 && "hidden")}>
            <Field label="Full name" htmlFor="name">
              <Input id="name" name="name" required defaultValue={defaultName} />
            </Field>
            <Field label="Date of birth" htmlFor="dob">
              <Input id="dob" name="dateOfBirth" type="date" required max={new Date().toISOString().slice(0, 10)} />
            </Field>
            <Field label="Gender (optional)" htmlFor="gender">
              <Select id="gender" name="gender" defaultValue="">
                <option value="">Prefer not to say</option>
                <option>Female</option>
                <option>Male</option>
                <option>Non-binary</option>
                <option>Other</option>
              </Select>
            </Field>
          </div>
          <div data-step="1" className={cn("space-y-4", step !== 1 && "hidden")}>
            <Field label="Blood group (optional)" htmlFor="bg">
              <Select id="bg" name="bloodGroup" defaultValue="">
                <option value="">Unknown</option>
                {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </Select>
            </Field>
            <Field label="Allergies" htmlFor="allergies" hint="e.g. Penicillin, peanuts. Leave blank if none.">
              <Textarea id="allergies" name="allergies" />
            </Field>
            <Field
              label="Documented health conditions"
              htmlFor="conditions"
              hint="Only conditions a doctor has documented. Separate with commas, e.g. Diabetes, Hypertension."
            >
              <Input id="conditions" name="conditions" />
            </Field>
          </div>
          <div data-step="2" className={cn("space-y-4", step !== 2 && "hidden")}>
            <Field label="Contact name" htmlFor="en">
              <Input id="en" name="emergencyName" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Phone" htmlFor="ep">
                <Input id="ep" name="emergencyPhone" type="tel" />
              </Field>
              <Field label="Relationship" htmlFor="er">
                <Input id="er" name="emergencyRelation" placeholder="e.g. Daughter" />
              </Field>
            </div>
          </div>
        </div>
        <div className="mt-8 flex justify-between">
          <Button type="button" variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0}>
            <ArrowLeft className="size-4" /> Back
          </Button>
          {step < STEPS.length - 1 ? (
            <Button type="button" onClick={next}>
              Continue <ArrowRight className="size-4" />
            </Button>
          ) : (
            <SubmitButton>Finish setup</SubmitButton>
          )}
        </div>
      </ActionForm>
    </Card>
  );
}
