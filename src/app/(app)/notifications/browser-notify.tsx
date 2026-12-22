"use client";
import * as React from "react";
import { BellRing } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui";

/** Opt-in browser notifications. Shows unread items once permission is granted. */
export function BrowserNotify({ latest }: { latest: { id: string; title: string; body: string }[] }) {
  const [perm, setPerm] = React.useState<NotificationPermission | "unsupported">("default");

  React.useEffect(() => {
    if (!("Notification" in window)) return setPerm("unsupported");
    setPerm(Notification.permission);
  }, []);

  React.useEffect(() => {
    if (perm !== "granted") return;
    const shown = new Set<string>(JSON.parse(sessionStorage.getItem("cl_shown") ?? "[]"));
    for (const n of latest) {
      if (shown.has(n.id)) continue;
      new Notification(n.title, { body: n.body, tag: n.id });
      shown.add(n.id);
    }
    sessionStorage.setItem("cl_shown", JSON.stringify([...shown]));
  }, [perm, latest]);

  if (perm === "unsupported" || perm === "granted") return null;
  return (
    <Button
      variant="outline"
      onClick={async () => {
        const p = await Notification.requestPermission();
        setPerm(p);
        if (p === "granted") toast.success("Browser notifications enabled");
        else toast.message("Browser notifications were not enabled");
      }}
    >
      <BellRing className="size-4" /> Enable browser alerts
    </Button>
  );
}
