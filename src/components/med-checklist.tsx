"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Moon, Sun, X } from "lucide-react";
import { logMedication } from "@/app/actions/data";
import { cn } from "@/lib/utils";

export type Dose = {
  medId: string;
  name: string;
  dosage: string;
  slot: "MORNING" | "EVENING";
  status: "TAKEN" | "SKIPPED" | null;
};

export function MedChecklist({ doses, canLog }: { doses: Dose[]; canLog: boolean }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const done = doses.filter((d) => d.status).length;
  const pct = doses.length ? Math.round((done / doses.length) * 100) : 0;

  const log = (d: Dose, status: "TAKEN" | "SKIPPED") =>
    start(async () => {
      const r = await logMedication(d.medId, d.slot, status);
      if (r.ok) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.error);
    });

  return (
    <div>
      <div className="mb-4 flex items-center gap-3 px-5">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gradient-to-r from-brand to-teal-400 transition-all duration-500" style={{ width: `${pct}%` }} />
        </div>
        <span className="text-xs font-medium text-muted">
          {done}/{doses.length} logged
        </span>
      </div>
      <ul className="divide-y divide-slate-100">
        {doses.map((d) => (
          <li key={d.medId + d.slot} className="flex items-center gap-3 px-5 py-3">
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-xl",
                d.slot === "MORNING" ? "bg-amber-50 text-amber-600" : "bg-indigo-50 text-indigo-600",
              )}
            >
              {d.slot === "MORNING" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn("truncate text-sm font-medium", d.status === "TAKEN" && "text-muted line-through")}>{d.name}</p>
              <p className="truncate text-xs text-muted">
                {d.dosage} · {d.slot === "MORNING" ? "Morning" : "Evening"}
              </p>
            </div>
            {d.status && (
              <span className={cn("text-xs font-medium", d.status === "TAKEN" ? "text-ok" : "text-warn")}>
                {d.status === "TAKEN" ? "Taken" : "Skipped"}
              </span>
            )}
            {canLog && (
              <div className="flex gap-1">
                <button
                  disabled={pending}
                  onClick={() => log(d, "TAKEN")}
                  className={cn(
                    "grid size-8 place-items-center rounded-lg border transition hover:-translate-y-px",
                    d.status === "TAKEN" ? "border-ok bg-ok text-white" : "border-slate-200 text-slate-400 hover:border-ok hover:text-ok",
                  )}
                  aria-label={`Mark ${d.name} ${d.slot.toLowerCase()} as taken`}
                  title="Taken"
                >
                  <Check className="size-4" />
                </button>
                <button
                  disabled={pending}
                  onClick={() => log(d, "SKIPPED")}
                  className={cn(
                    "grid size-8 place-items-center rounded-lg border transition hover:-translate-y-px",
                    d.status === "SKIPPED" ? "border-warn bg-warn text-white" : "border-slate-200 text-slate-400 hover:border-warn hover:text-warn",
                  )}
                  aria-label={`Mark ${d.name} ${d.slot.toLowerCase()} as skipped`}
                  title="Skipped"
                >
                  <X className="size-4" />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
