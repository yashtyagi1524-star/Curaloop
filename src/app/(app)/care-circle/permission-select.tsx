"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateMemberPermission } from "@/app/actions/data";
import { PERMISSIONS } from "@/lib/constants";

export function PermissionSelect({ memberId, value }: { memberId: string; value: string }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  return (
    <select
      aria-label="Permission level"
      defaultValue={value}
      disabled={pending}
      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm focus:border-brand focus:outline-none"
      onChange={(e) => {
        const v = e.target.value;
        start(async () => {
          const r = await updateMemberPermission(memberId, v);
          if (r.ok) {
            toast.success(r.message);
            router.refresh();
          } else toast.error(r.error);
        });
      }}
    >
      {Object.entries(PERMISSIONS).map(([k, l]) => (
        <option key={k} value={k}>{l}</option>
      ))}
    </select>
  );
}
