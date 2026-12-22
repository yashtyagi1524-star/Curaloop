"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import {
  Bell,
  BookOpenText,
  CalendarClock,
  FileText,
  HeartHandshake,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  Settings,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn, initials } from "@/lib/utils";
import { Logo } from "./logo";
import { logoutAction } from "@/app/actions/auth";
import { switchPatient } from "@/app/actions/data";

export const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/records", label: "Records", icon: FileText },
  { href: "/timeline", label: "Timeline", icon: History },
  { href: "/medications", label: "Medications", icon: Pill },
  { href: "/appointments", label: "Appointments", icon: CalendarClock },
  { href: "/guidance", label: "Health Guidance", icon: BookOpenText },
  { href: "/care-circle", label: "Care Circle", icon: HeartHandshake },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/settings", label: "Settings", icon: Settings },
];

type Props = {
  user: { name: string; email: string; role: string };
  unread: number;
  patients: { id: string; name: string }[];
  activePatientId?: string;
};

function NavLinks({ unread, onNavigate }: { unread: number; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav className="space-y-0.5">
      {NAV.map((n) => {
        const active = path === n.href || path.startsWith(n.href + "/");
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={onNavigate}
            className={cn(
              "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors",
              active ? "bg-brand-soft font-medium text-brand-dark" : "text-slate-600 hover:bg-slate-100 hover:text-ink",
            )}
          >
            {active && <span className="absolute inset-y-1.5 -left-3 w-1 rounded-r-full bg-brand" />}
            <n.icon className={cn("size-[18px]", active ? "text-brand" : "text-slate-400 group-hover:text-slate-600")} />
            {n.label}
            {n.href === "/notifications" && unread > 0 && (
              <span className="ml-auto rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-semibold text-white">{unread}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function PatientSwitcher({ patients, activePatientId }: Pick<Props, "patients" | "activePatientId">) {
  const router = useRouter();
  if (patients.length === 0) return null;
  return (
    <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50/60 p-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-blue-700">Caring for</p>
      {patients.length === 1 ? (
        <p className="mt-0.5 text-sm font-medium text-ink">{patients[0]!.name}</p>
      ) : (
        <select
          className="mt-1 w-full rounded-lg border border-blue-200 bg-white px-2 py-1 text-sm"
          value={activePatientId}
          onChange={async (e) => {
            const r = await switchPatient(e.target.value);
            if (r.ok) router.refresh();
            else toast.error(r.error);
          }}
        >
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

function UserBlock({ user }: Pick<Props, "user">) {
  return (
    <div className="flex items-center gap-3 border-t border-slate-200/70 pt-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand to-med text-xs font-semibold text-white">
        {initials(user.name)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{user.name}</p>
        <p className="truncate text-xs text-muted">{user.role === "CAREGIVER" ? "Caregiver" : "Patient"}</p>
      </div>
      <form action={logoutAction}>
        <button className="rounded-lg p-2 text-muted transition hover:bg-slate-100 hover:text-danger" title="Sign out" aria-label="Sign out">
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );
}

export function AppNav(props: Props) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      {/* Desktop / tablet sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/70 bg-white/80 px-4 py-5 backdrop-blur lg:flex">
        <Logo href="/dashboard" className="mb-7 px-2" />
        <PatientSwitcher patients={props.patients} activePatientId={props.activePatientId} />
        <div className="flex-1 overflow-y-auto pl-3 -ml-3">
          <NavLinks unread={props.unread} />
        </div>
        <UserBlock user={props.user} />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/70 bg-white/85 px-4 py-3 backdrop-blur lg:hidden">
        <Logo href="/dashboard" />
        <div className="flex items-center gap-1">
          <Link href="/notifications" className="relative rounded-lg p-2 text-slate-600" aria-label="Notifications">
            <Bell className="size-5" />
            {props.unread > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-danger" />}
          </Link>
          <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-slate-600" aria-label="Open menu">
            <Menu className="size-5" />
          </button>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-72 flex-col bg-white px-4 py-5 shadow-lift animate-pop">
            <div className="mb-6 flex items-center justify-between px-2">
              <Logo href="/dashboard" />
              <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-muted" aria-label="Close menu">
                <X className="size-5" />
              </button>
            </div>
            <PatientSwitcher patients={props.patients} activePatientId={props.activePatientId} />
            <div className="flex-1 overflow-y-auto pl-3 -ml-3">
              <NavLinks unread={props.unread} onNavigate={() => setOpen(false)} />
            </div>
            <UserBlock user={props.user} />
          </div>
        </div>
      )}

      {/* Mobile bottom nav */}
      <MobileBottomNav />
    </>
  );
}

function MobileBottomNav() {
  const path = usePathname();
  const items = [NAV[0], NAV[1], NAV[3], NAV[4], NAV[6]];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      {items.map((n) => {
        const active = path.startsWith(n!.href);
        const Icon = n!.icon;
        return (
          <Link
            key={n!.href}
            href={n!.href}
            className={cn("flex flex-col items-center gap-0.5 py-2.5 text-[10px]", active ? "text-brand" : "text-slate-500")}
          >
            <Icon className="size-5" />
            {n!.label.split(" ")[0]}
          </Link>
        );
      })}
    </nav>
  );
}
