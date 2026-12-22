import { Field, Input } from "@/components/ui";

type Med = {
  name: string;
  dosage: string;
  morning: boolean;
  evening: boolean;
  startDate: string;
  endDate: string | null;
  doctor: string | null;
  active: boolean;
};

export function MedFields({ med }: { med?: Med }) {
  const d = (s?: string | null) => (s ? s.slice(0, 10) : "");
  return (
    <>
      <Field label="Medicine name" htmlFor="m-name">
        <Input id="m-name" name="name" required defaultValue={med?.name} placeholder="e.g. Metformin" />
      </Field>
      <Field label="Dosage as prescribed" htmlFor="m-dose" hint="Copy exactly from your prescription. CuraLoop never suggests doses.">
        <Input id="m-dose" name="dosage" required defaultValue={med?.dosage} placeholder="e.g. 500 mg, 1 tablet after food" />
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">When</legend>
        <div className="flex gap-3">
          {[
            ["morning", "Morning", med?.morning ?? true],
            ["evening", "Evening", med?.evening ?? false],
          ].map(([n, l, c]) => (
            <label key={n as string} className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
              <input type="checkbox" name={n as string} defaultChecked={c as boolean} className="accent-[#0F766E]" /> {l as string}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date" htmlFor="m-start">
          <Input id="m-start" name="startDate" type="date" required defaultValue={d(med?.startDate) || new Date().toISOString().slice(0, 10)} />
        </Field>
        <Field label="End date (optional)" htmlFor="m-end">
          <Input id="m-end" name="endDate" type="date" defaultValue={d(med?.endDate)} />
        </Field>
      </div>
      <Field label="Prescribing doctor" htmlFor="m-doc">
        <Input id="m-doc" name="doctor" defaultValue={med?.doctor ?? ""} placeholder="Optional" />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={med?.active ?? true} className="accent-[#0F766E]" /> Active
      </label>
    </>
  );
}
