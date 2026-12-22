import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, FileImage, FileText, Search, Sparkles, FolderOpen } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { pageCtx } from "@/lib/page";
import { can } from "@/lib/permissions";
import { DOC_CATEGORIES, type DocCategory } from "@/lib/constants";
import { fmtDate } from "@/lib/utils";
import { Badge, buttonClass, Card, EmptyState, Input, PageHeader, Select } from "@/components/ui";
import { NoAccess } from "@/components/no-access";
import { UploadButton } from "./upload";

export default async function RecordsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; from?: string; to?: string }>;
}) {
  const { ctx, allowed } = await pageCtx(can.viewRecords);
  const sp = await searchParams;
  const header = (
    <PageHeader
      title="Medical records"
      description="All your reports, prescriptions and summaries — stored privately."
      action={can.edit(ctx.access) && <Suspense><UploadButton /></Suspense>}
    />
  );
  if (!allowed) return <>{header}<NoAccess what="medical records" /></>;

  const where: Prisma.MedicalDocumentWhereInput = { userId: ctx.patientId };
  if (sp.q) where.OR = [{ title: { contains: sp.q } }, { facility: { contains: sp.q } }];
  if (sp.category && sp.category in DOC_CATEGORIES) where.category = sp.category;
  const dateFilter: Prisma.DateTimeFilter = {};
  if (sp.from && !isNaN(Date.parse(sp.from))) dateFilter.gte = new Date(sp.from);
  if (sp.to && !isNaN(Date.parse(sp.to))) dateFilter.lte = new Date(sp.to + "T23:59:59");
  if (Object.keys(dateFilter).length) where.documentDate = dateFilter;

  const docs = await db.medicalDocument.findMany({
    where,
    orderBy: { documentDate: "desc" },
    include: { explanation: { select: { id: true } } },
  });
  const filtered = !!(sp.q || sp.category || sp.from || sp.to);

  return (
    <>
      {header}
      <Card className="mb-5 p-4">
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_200px_160px_160px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input name="q" defaultValue={sp.q} placeholder="Search title or hospital…" className="pl-9" aria-label="Search" />
          </div>
          <Select name="category" defaultValue={sp.category ?? ""} aria-label="Category">
            <option value="">All categories</option>
            {Object.entries(DOC_CATEGORIES).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
          <Input type="date" name="from" defaultValue={sp.from} aria-label="From date" />
          <Input type="date" name="to" defaultValue={sp.to} aria-label="To date" />
          <div className="flex gap-2">
            <button className={buttonClass("primary", "flex-1")}>Filter</button>
            {filtered && <Link href="/records" className={buttonClass("ghost")}>Clear</Link>}
          </div>
        </form>
      </Card>

      {docs.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FolderOpen className="size-6" />}
            title={filtered ? "No documents match your filters" : "No medical records yet"}
            body={filtered ? "Try a different search or clear the filters." : "Upload your first lab report, prescription or discharge summary to get started."}
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {docs.map((d) => (
            <Link key={d.id} href={`/records/${d.id}`} className="group">
              <Card className="flex h-full flex-col p-5 transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-lift">
                <div className="flex items-start justify-between">
                  <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-med">
                    {d.mimeType === "application/pdf" ? <FileText className="size-5" /> : <FileImage className="size-5" />}
                  </span>
                  {d.explanation ? (
                    <Badge tone="teal"><Sparkles className="size-3" /> AI explained</Badge>
                  ) : d.status === "FAILED" ? (
                    <Badge tone="amber">Explanation failed</Badge>
                  ) : (
                    <Badge>Not explained</Badge>
                  )}
                </div>
                <h3 className="mt-4 line-clamp-2 font-semibold">{d.title}</h3>
                <p className="mt-1 text-sm text-muted">{d.facility ?? "—"}</p>
                <div className="mt-auto flex items-center justify-between pt-4 text-xs text-muted">
                  <span>
                    {DOC_CATEGORIES[d.category as DocCategory]} · {fmtDate(d.documentDate)}
                  </span>
                  <ArrowRight className="size-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand" />
                </div>
                {d.isDemo && <span className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-amber-600">Demo data · synthetic</span>}
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
