"use client";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { FileUp, Loader2, UploadCloud } from "lucide-react";
import { uploadDocument } from "@/app/actions/data";
import { Modal } from "@/components/client";
import { Button, Field, Input, Select } from "@/components/ui";
import { DOC_CATEGORIES, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function UploadButton() {
  const params = useSearchParams();
  const router = useRouter();
  const [open, setOpen] = React.useState(params.get("upload") === "1");
  const [file, setFile] = React.useState<File | null>(null);
  const [drag, setDrag] = React.useState(false);
  const [pending, start] = React.useTransition();

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!["application/pdf", "image/jpeg", "image/png"].includes(f.type)) return toast.error("Only PDF, JPG and PNG files are allowed");
    if (f.size > MAX_UPLOAD_BYTES) return toast.error(`File is larger than ${MAX_UPLOAD_MB} MB`);
    setFile(f);
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <FileUp className="size-4" /> Upload document
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Upload medical document">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!file) return toast.error("Please choose a file");
            const fd = new FormData(e.currentTarget);
            fd.set("file", file);
            start(async () => {
              const r = await uploadDocument(fd);
              if (r.ok) {
                toast.success(r.message);
                setOpen(false);
                setFile(null);
                if (r.redirectTo) router.push(r.redirectTo);
              } else toast.error(r.error);
            });
          }}
        >
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              pick(e.dataTransfer.files[0]);
            }}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition",
              drag ? "border-brand bg-brand-soft" : file ? "border-teal-300 bg-brand-soft/50" : "border-slate-200 hover:border-brand/50 hover:bg-slate-50",
            )}
          >
            <UploadCloud className="size-8 text-brand" />
            {file ? (
              <>
                <p className="mt-2 text-sm font-medium">{file.name}</p>
                <p className="text-xs text-muted">{(file.size / 1024).toFixed(0)} KB · click to change</p>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm font-medium">Drop a file here or click to browse</p>
                <p className="text-xs text-muted">PDF, JPG or PNG · up to {MAX_UPLOAD_MB} MB · stored privately</p>
              </>
            )}
            <input type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
          <Field label="Title" htmlFor="title">
            <Input id="title" name="title" required placeholder="e.g. HbA1c & Lipid Profile" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="category">
              <Select id="category" name="category" defaultValue="LAB_REPORT">
                {Object.entries(DOC_CATEGORIES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Document date" htmlFor="documentDate">
              <Input id="documentDate" name="documentDate" type="date" required max={new Date().toISOString().slice(0, 10)} />
            </Field>
          </div>
          <Field label="Hospital / laboratory" htmlFor="facility">
            <Input id="facility" name="facility" placeholder="Optional" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />} {pending ? "Uploading…" : "Upload"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
