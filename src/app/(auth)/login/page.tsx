import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/client";
import { Field, Input } from "@/components/ui";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
      <p className="mt-1 text-sm text-muted">Sign in to your CuraLoop AI account.</p>
      <ActionForm action={loginAction} resetOnSuccess={false} className="mt-8 space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </Field>
        <SubmitButton className="w-full">Sign in</SubmitButton>
      </ActionForm>
      <div className="mt-6 rounded-xl border border-dashed border-teal-200 bg-brand-soft/60 p-3 text-xs text-brand-dark">
        <b>Demo:</b> ramesh.demo@curaloop.test · Demo@1234 (caregivers: priya.demo@ / arjun.demo@curaloop.test)
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        New to CuraLoop?{" "}
        <Link href="/register" className="font-medium text-brand hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
