"use client";
// Client interaction helpers: action forms with toasts, confirm dialogs, modals.
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, X } from "lucide-react";
import type { ActionResult } from "@/lib/utils";
import { Button } from "./ui";
import { cn } from "@/lib/utils";

type Action = (fd: FormData) => Promise<ActionResult>;

/** Form wired to a server action: pending state, toast on success/error, optional reset. */
export function ActionForm({
  action,
  children,
  className,
  onSuccess,
  resetOnSuccess = true,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  onSuccess?: () => void;
  resetOnSuccess?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const ref = React.useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          try {
            const res = await action(fd);
            if (res.ok) {
              if (res.message) toast.success(res.message);
              if (resetOnSuccess) ref.current?.reset();
              onSuccess?.();
              if (res.redirectTo) router.push(res.redirectTo);
              router.refresh();
            } else toast.error(res.error);
          } catch {
            toast.error("Something went wrong. Please try again.");
          }
        });
      }}
    >
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
    </form>
  );
}

export function SubmitButton({
  children,
  variant,
  className,
}: {
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "danger" | "outline";
  className?: string;
}) {
  return (
    <Button type="submit" variant={variant} className={cn("group", className)}>
      <Loader2 className="hidden size-4 animate-spin group-disabled:block" />
      {children}
    </Button>
  );
}

/** Runs a server action from a button, with optional confirmation dialog. */
export function ActionButton({
  action,
  children,
  confirm,
  variant = "outline",
  className,
  title,
}: {
  action: () => Promise<ActionResult>;
  children: React.ReactNode;
  confirm?: { title: string; body: string; cta?: string };
  variant?: "primary" | "secondary" | "danger" | "outline" | "ghost";
  className?: string;
  title?: string;
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [open, setOpen] = React.useState(false);
  const run = () =>
    start(async () => {
      try {
        const res = await action();
        setOpen(false);
        if (res.ok) {
          if (res.message) toast.success(res.message);
          if (res.redirectTo) router.push(res.redirectTo);
          else router.refresh();
        } else toast.error(res.error);
      } catch {
        toast.error("Something went wrong. Please try again.");
      }
    });
  return (
    <>
      <Button
        type="button"
        variant={variant}
        className={className}
        disabled={pending}
        title={title}
        aria-label={title}
        onClick={() => (confirm ? setOpen(true) : run())}
      >
        {pending && !confirm ? <Loader2 className="size-4 animate-spin" /> : children}
      </Button>
      {confirm && (
        <Modal open={open} onClose={() => setOpen(false)} title={confirm.title}>
          <p className="text-sm text-muted">{confirm.body}</p>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button variant="danger" onClick={run} disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {confirm.cta ?? "Delete"}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal aria-label={title}>
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] animate-[fade-up_0.2s_ease-out]" onClick={onClose} />
      <div
        className={cn(
          "relative max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-6 shadow-lift animate-pop sm:rounded-2xl",
          wide ? "sm:max-w-2xl" : "sm:max-w-lg",
        )}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-slate-100" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Button that opens a modal containing a server-action form. */
export function FormModal({
  trigger,
  title,
  action,
  children,
  submitLabel = "Save",
  wide,
  triggerVariant = "primary",
  triggerClassName,
  defaultOpen = false,
}: {
  defaultOpen?: boolean;
  trigger: React.ReactNode;
  title: string;
  action: Action;
  children: React.ReactNode;
  submitLabel?: string;
  wide?: boolean;
  triggerVariant?: "primary" | "secondary" | "outline" | "ghost";
  triggerClassName?: string;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <>
      <Button variant={triggerVariant} className={triggerClassName} onClick={() => setOpen(true)}>
        {trigger}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={title} wide={wide}>
        <ActionForm action={action} onSuccess={() => setOpen(false)} className="space-y-4">
          {children}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton>{submitLabel}</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
