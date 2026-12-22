import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { Logo } from "@/components/logo";
import { OnboardingWizard } from "./wizard";

export default async function OnboardingPage() {
  const user = await requireUser();
  if (user.role !== "PATIENT") redirect("/dashboard");
  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-2xl px-5 py-8">
        <Logo />
        <div className="mt-10 animate-fade-up">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Let’s set up your health profile</h1>
          <p className="mt-1 text-sm text-muted">
            Only the essentials. Optional fields can be skipped and edited later in Settings.
          </p>
          <OnboardingWizard defaultName={user.name} />
        </div>
      </div>
    </div>
  );
}
