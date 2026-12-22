import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm animate-fade-up">{children}</div>
        </div>
        <p className="text-xs text-muted">© {new Date().getFullYear()} CuraLoop AI · Not a diagnostic service</p>
      </div>
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-dark via-brand to-[#1e5fae] lg:block">
        <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:24px_24px]" />
        <div className="relative flex h-full flex-col justify-end p-14 text-white">
          <div className="mb-8 max-w-md rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur">
            <p className="text-sm text-teal-50/90">AI explanation · Lab Report</p>
            <p className="mt-2 text-lg leading-relaxed">
              “This report measures your HbA1c, which reflects average blood sugar over the past 2–3 months…”
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs text-teal-50/80">
              <ShieldCheck className="size-4" /> Educational only — discuss results with your doctor
            </div>
          </div>
          <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight">
            Your health story, organized and understood.
          </h2>
          <p className="mt-3 max-w-md text-teal-50/80">
            Records, reports, routines and the people who care for you — connected in one place.
          </p>
        </div>
      </div>
    </div>
  );
}
