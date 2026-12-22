import Link from "next/link";
import { Bell, CalendarClock, CheckCheck, FileText, HeartHandshake, Pill } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { fmtDateTime, cn } from "@/lib/utils";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/client";
import { markAllNotificationsRead, markNotificationRead } from "@/app/actions/data";
import { BrowserNotify } from "./browser-notify";

const ICON: Record<string, typeof Bell> = {
  MEDICATION: Pill,
  APPOINTMENT: CalendarClock,
  INVITATION: HeartHandshake,
  INVITE_ACCEPTED: HeartHandshake,
  DOCUMENT: FileText,
};

export default async function NotificationsPage() {
  const user = await requireUser();
  const items = await db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
  const unread = items.filter((i) => !i.read);

  return (
    <>
      <PageHeader
        title="Notifications"
        description={unread.length ? `${unread.length} unread` : "You're all caught up."}
        action={
          <div className="flex gap-2">
            <BrowserNotify latest={unread.slice(0, 3).map((n) => ({ id: n.id, title: n.title, body: n.body ?? "" }))} />
            {unread.length > 0 && (
              <ActionButton action={markAllNotificationsRead} variant="outline"><CheckCheck className="size-4" /> Mark all read</ActionButton>
            )}
          </div>
        }
      />
      <Card>
        {items.length === 0 ? (
          <EmptyState icon={<Bell className="size-6" />} title="No notifications yet" body="Medication reminders, appointments and Care Circle updates will appear here." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((n) => {
              const Icon = ICON[n.type] ?? Bell;
              return (
                <li key={n.id} className={cn("flex items-start gap-3 px-5 py-4", !n.read && "bg-brand-soft/40")}>
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", n.read ? "bg-slate-100 text-slate-500" : "bg-brand-soft text-brand")}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm", !n.read && "font-semibold")}>{n.title}</p>
                    {n.body && <p className="text-sm text-muted">{n.body}</p>}
                    <div className="mt-1 flex items-center gap-3 text-xs text-slate-400">
                      <span>{fmtDateTime(n.createdAt)}</span>
                      {n.link && <Link href={n.link} className="font-medium text-brand hover:underline">Open</Link>}
                    </div>
                  </div>
                  {!n.read && (
                    <ActionButton action={markNotificationRead.bind(null, n.id)} variant="ghost" className="h-8 px-2 text-xs">Mark read</ActionButton>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
