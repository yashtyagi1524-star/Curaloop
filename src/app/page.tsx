import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  Check,
  FileLock2,
  FileText,
  HeartHandshake,
  History,
  KeyRound,
  Pill,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Sun,
  UploadCloud,
  Users,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/logo";
import { buttonClass } from "@/components/ui";
import { DISCLAIMER } from "@/lib/constants";

const FEATURES = [
  { icon: FileText, title: "Unified medical records", body: "Upload lab reports, prescriptions and discharge summaries. Search and filter everything in seconds.", tone: "bg-blue-50 text-med" },
  { icon: Sparkles, title: "AI report explanations", body: "Plain-language summaries of what each test measures and the terms used — never a diagnosis.", tone: "bg-brand-soft text-brand" },
  { icon: History, title: "Health timeline", body: "Your reports, visits and medicines arranged into one chronological health story.", tone: "bg-violet-50 text-violet-600" },
  { icon: Pill, title: "Medication routines", body: "A daily checklist of doses exactly as prescribed, with history you can share at appointments.", tone: "bg-amber-50 text-amber-600" },
  { icon: CalendarClock, title: "Appointment reminders", body: "Keep track of upcoming visits, notes and questions — and never miss a follow-up.", tone: "bg-rose-50 text-rose-600" },
  { icon: HeartHandshake, title: "Care Circle", body: "Invite family caregivers with granular permissions you control and can revoke instantly.", tone: "bg-green-50 text-ok" },
];

const STEPS = [
  { icon: UploadCloud, title: "Upload", body: "Add PDFs or photos of your medical documents. They're stored privately." },
  { icon: Sparkles, title: "Understand", body: "Get a simple explanation and questions to discuss with your doctor." },
  { icon: Sun, title: "Stay on track", body: "Follow daily medication checklists and appointment reminders." },
  { icon: Users, title: "Coordinate", body: "Share exactly the right information with the people who care for you." },
];

function DashboardPreview() {
  return (
    <div className="relative mx-auto mt-16 max-w-5xl">
      <div className="absolute -inset-x-10 -top-10 bottom-0 -z-10 rounded-[40px] bg-gradient-to-b from-teal-200/40 via-blue-200/30 to-transparent blur-3xl" />
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_30px_80px_-20px_rgba(15,23,42,0.25)]">
        <div className="flex items-center gap-1.5 border-b border-slate-100 bg-slate-50/80 px-4 py-3">
          <span className="size-2.5 rounded-full bg-red-300" /><span className="size-2.5 rounded-full bg-amber-300" /><span className="size-2.5 rounded-full bg-green-300" />
          <span className="ml-4 rounded-md bg-white px-3 py-0.5 text-[11px] text-slate-400 ring-1 ring-slate-200">app.curaloop.ai/dashboard</span>
        </div>
        <div className="grid grid-cols-12 gap-0">
          <div className="col-span-3 hidden border-r border-slate-100 p-4 md:block">
            <div className="mb-5 flex items-center gap-2"><LogoMark className="size-6" /><span className="text-sm font-semibold">CuraLoop</span></div>
            {["Dashboard", "Records", "Timeline", "Medications", "Appointments", "Care Circle"].map((n, i) => (
              <div key={n} className={`mb-1 rounded-lg px-3 py-1.5 text-xs ${i === 0 ? "bg-brand-soft font-medium text-brand-dark" : "text-slate-500"}`}>{n}</div>
            ))}
          </div>
          <div className="col-span-12 space-y-3 bg-canvas p-4 md:col-span-9 sm:p-5">
            <div className="rounded-xl bg-gradient-to-r from-brand-dark to-brand p-4 text-white">
              <p className="text-[11px] opacity-80">Tuesday, 22 December</p>
              <p className="text-base font-semibold">Good morning, Asha</p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[["2/3", "Doses today"], ["12", "Records"], ["28 Dec", "Next visit"]].map(([v, l]) => (
                <div key={l} className="rounded-xl border border-slate-100 bg-white p-3"><p className="text-lg font-semibold">{v}</p><p className="text-[11px] text-slate-500">{l}</p></div>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-100 bg-white p-3">
                <p className="mb-2 text-xs font-semibold">Today&apos;s medications</p>
                {[["Medicine A", "Morning", true], ["Medicine B", "Morning", true], ["Medicine A", "Evening", false]].map(([n, s, d], i) => (
                  <div key={i} className="flex items-center justify-between border-t border-slate-50 py-1.5 text-[11px]">
                    <span className={d ? "text-slate-400 line-through" : ""}>{n as string} · {s as string}</span>
                    <span className={`grid size-4 place-items-center rounded ${d ? "bg-ok text-white" : "border border-slate-200"}`}>{d && <Check className="size-3" />}</span>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-teal-100 bg-brand-soft/60 p-3">
                <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-brand-dark"><Sparkles className="size-3" /> AI explanation</p>
                <p className="text-[11px] leading-relaxed text-slate-600">This lab report measures your HbA1c, a test that reflects average blood sugar over roughly 2–3 months. Questions to ask your doctor…</p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-[11px] text-slate-400">Illustrative preview with sample content</p>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="bg-white">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm text-slate-600 md:flex">
            <a href="#features" className="hover:text-ink">Features</a>
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#security" className="hover:text-ink">Security</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className={buttonClass("ghost", "hidden sm:inline-flex")}>Sign in</Link>
            <Link href="/register" className={buttonClass("primary")}>Get Started</Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="grid-bg absolute inset-0 -z-10" />
        <div className="mx-auto max-w-6xl px-5 pb-20 pt-16 text-center sm:pt-24">
          <span className="inline-flex animate-fade-up items-center gap-2 rounded-full border border-teal-200 bg-brand-soft px-3 py-1 text-xs font-medium text-brand-dark">
            <Sparkles className="size-3.5" /> Your Health Information, Connected in One Place
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl animate-fade-up text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-6xl">
            Your Health Story,{" "}
            <span className="bg-gradient-to-r from-brand to-med bg-clip-text text-transparent">All in One Place.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl animate-fade-up text-lg leading-relaxed text-muted">
            Understand your medical reports, manage everyday health routines, and keep your loved ones connected with CuraLoop AI.
          </p>
          <div className="mt-8 flex animate-fade-up flex-col justify-center gap-3 sm:flex-row">
            <Link href="/register" className={buttonClass("primary", "h-12 px-6 text-base hover:-translate-y-0.5")}>
              Get Started — it&apos;s free <ArrowRight className="size-4" />
            </Link>
            <a href="#features" className={buttonClass("outline", "h-12 px-6 text-base")}>Explore Features</a>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted">
            {["Private document storage", "Not a diagnosis tool", "You control sharing"].map((t) => (
              <span key={t} className="flex items-center gap-1.5"><Check className="size-4 text-brand" /> {t}</span>
            ))}
          </div>
          <DashboardPreview />
        </div>
      </section>

      {/* Workflow strip */}
      <section className="border-y border-slate-100 bg-canvas">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-5 py-8 text-center text-sm font-medium text-slate-600 md:grid-cols-4">
          {["Scattered medical records", "Simple AI explanations", "Daily health routines", "Family care coordination"].map((s, i) => (
            <div key={s} className="flex items-center justify-center gap-2">
              <span className="grid size-6 place-items-center rounded-full bg-brand text-[11px] font-semibold text-white">{i + 1}</span> {s}
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold text-brand">Features</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Everything your health information needs</h2>
          <p className="mt-3 text-muted">One calm, organized place for the records, routines and people involved in your care.</p>
        </div>
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="group rounded-2xl border border-slate-200/70 bg-white p-6 shadow-card transition duration-200 hover:-translate-y-1 hover:shadow-lift">
              <span className={`grid size-11 place-items-center rounded-xl ${f.tone}`}><f.icon className="size-5" /></span>
              <h3 className="mt-5 font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 bg-gradient-to-b from-canvas to-white">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-brand">How it works</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">From paperwork to peace of mind</h2>
          </div>
          <div className="relative mt-14 grid gap-8 md:grid-cols-4">
            <div className="absolute left-0 right-0 top-6 hidden h-px bg-gradient-to-r from-transparent via-teal-200 to-transparent md:block" />
            {STEPS.map((s, i) => (
              <div key={s.title} className="relative text-center">
                <span className="relative mx-auto grid size-12 place-items-center rounded-2xl bg-white text-brand shadow-lift ring-1 ring-teal-100"><s.icon className="size-5" /></span>
                <p className="mt-4 text-xs font-semibold text-muted">STEP {i + 1}</p>
                <h3 className="mt-1 font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security */}
      <section id="security" className="scroll-mt-20 px-5 py-24">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-ink text-white">
          <div className="grid gap-10 p-8 sm:p-12 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium"><ShieldCheck className="size-3.5" /> Security & privacy</span>
              <h2 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">Built so your information stays yours</h2>
              <p className="mt-4 text-slate-300">
                CuraLoop AI is designed around least-privilege access. Every request is authorized on the server, and you decide exactly who can see what.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { icon: FileLock2, t: "Private storage", d: "Documents are never exposed through public URLs." },
                { icon: KeyRound, t: "Secure accounts", d: "Hashed passwords and HTTP-only session cookies." },
                { icon: Users, t: "Granular sharing", d: "Per-caregiver permissions, revocable instantly." },
                { icon: ScrollText, t: "Audit trail", d: "See every view, download and sharing change." },
              ].map((x) => (
                <div key={x.t} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                  <x.icon className="size-5 text-teal-300" />
                  <p className="mt-3 font-semibold">{x.t}</p>
                  <p className="mt-1 text-sm text-slate-400">{x.d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 pb-24 text-center">
        <BellRing className="mx-auto size-8 text-brand" />
        <h2 className="mt-4 text-3xl font-bold tracking-tight">Start organizing your health today</h2>
        <p className="mt-2 text-muted">Set up your profile in under two minutes.</p>
        <Link href="/register" className={buttonClass("primary", "mt-6 h-12 px-6 text-base")}>Create free account <ArrowRight className="size-4" /></Link>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-100 bg-canvas">
        <div className="mx-auto max-w-6xl px-5 py-10">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <Logo />
            <div className="flex gap-6 text-sm text-muted">
              <a href="#features" className="hover:text-ink">Features</a>
              <a href="#security" className="hover:text-ink">Security</a>
              <Link href="/login" className="hover:text-ink">Sign in</Link>
            </div>
          </div>
          <p className="mt-8 max-w-3xl text-xs leading-relaxed text-slate-400">{DISCLAIMER}</p>
          <p className="mt-3 text-xs text-slate-400">© {new Date().getFullYear()} CuraLoop AI. Student MVP project.</p>
        </div>
      </footer>
    </div>
  );
}
