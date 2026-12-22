import Link from "next/link";
import { HeartHandshake, UserRound } from "lucide-react";
import { registerAction } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/client";
import { Field, Input } from "@/components/ui";

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-1 text-sm text-muted">Start organizing your health information in minutes.</p>
      <ActionForm action={registerAction} resetOnSuccess={false} className="mt-8 space-y-4">
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">I am a…</legend>
          <div className="grid grid-cols-2 gap-3">
            {[
              { v: "PATIENT", label: "Patient", icon: UserRound, d: "Manage my own health" },
              { v: "CAREGIVER", label: "Caregiver", icon: HeartHandshake, d: "Support a loved one" },
            ].map((o) => (
              <label
                key={o.v}
                className="cursor-pointer rounded-xl border border-slate-200 p-3 transition hover:border-brand/50 has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:checked]:ring-4 has-[:checked]:ring-brand/10"
              >
                <input type="radio" name="role" value={o.v} defaultChecked={o.v === "PATIENT"} className="sr-only" />
                <o.icon className="size-5 text-brand" />
                <div className="mt-2 text-sm font-medium">{o.label}</div>
                <div className="text-xs text-muted">{o.d}</div>
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Full name" htmlFor="name">
          <Input id="name" name="name" required autoComplete="name" />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" required autoComplete="email" />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 8 characters, including a letter and a number.">
          <Input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" />
        </Field>
        <SubmitButton className="w-full">Create account</SubmitButton>
      </ActionForm>
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
