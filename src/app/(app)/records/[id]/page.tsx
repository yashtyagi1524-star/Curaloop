import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BookA,
  Download,
  FlaskConical,
  HelpCircle,
  Info,
  ListChecks,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { db } from "@/lib/db";
import { pageCtx } from "@/lib/page";
import { can } from "@/lib/permissions";
import { audit } from "@/lib/events";
import { DISCLAIMER, DOC_CATEGORIES, type DocCategory } from "@/lib/constants";
import { ExplanationSchema } from "@/lib/ai";
import { fmtDate, fmtDateTime } from "@/lib/utils";
import { Badge, buttonClass, Card, CardHeader } from "@/components/ui";
import { ActionButton } from "@/components/client";
import { NoAccess } from "@/components/no-access";
import { deleteDocument, generateExplanation } from "@/app/actions/data";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { ctx, allowed } = await pageCtx(can.viewRecords);
  if (!allowed) return <NoAccess what="medical records" />;
  const { id } = await params;
  const doc = await db.medicalDocument.findFirst({
    where: { id, userId: ctx.patientId },
    include: { explanation: true },
  });
  if (!doc) notFound();
  if (ctx.access !== "OWNER") await audit(ctx.user.id, ctx.patientId, "DOCUMENT_OPENED", doc.id);

  const parsed = doc.explanation ? ExplanationSchema.safeParse(JSON.parse(doc.explanation.content)) : null;
  const exp = parsed?.success ? parsed.data : null;
  const edit = can.edit(ctx.access);
  const fileUrl = `/api/documents/${doc.id}/file`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href="/records" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
            <ArrowLeft className="size-4" /> Records
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">{doc.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Badge tone="blue">{DOC_CATEGORIES[doc.category as DocCategory]}</Badge>
            <span>{doc.facility ?? "Unknown facility"}</span>·<span>{fmtDate(doc.documentDate)}</span>
            {doc.isDemo && <Badge tone="amber">DEMO DATA · synthetic</Badge>}
          </div>
        </div>
        <div className="flex gap-2">
          <a href={`${fileUrl}?download=1`} className={buttonClass("outline")}>
            <Download className="size-4" /> Download
          </a>
          {edit && (
            <ActionButton
              action={deleteDocument.bind(null, doc.id)}
              variant="outline"
              className="text-danger hover:border-red-200 hover:bg-red-50"
              title="Delete document"
              confirm={{ title: "Delete this document?", body: "The file and its AI explanation will be permanently removed. This cannot be undone." }}
            >
              <Trash2 className="size-4" />
            </ActionButton>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Original document */}
        <Card className="overflow-hidden">
          <CardHeader title="Original document" subtitle={`${doc.fileName} · ${(doc.sizeBytes / 1024).toFixed(0)} KB`} />
          <div className="h-[560px] border-t border-slate-100 bg-slate-50">
            {doc.mimeType === "application/pdf" ? (
              <iframe src={fileUrl} title={doc.title} className="size-full" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={fileUrl} alt={doc.title} className="size-full object-contain" />
            )}
          </div>
        </Card>

        {/* AI explanation */}
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <ShieldAlert className="mt-0.5 size-5 shrink-0" />
            <p>{DISCLAIMER}</p>
          </div>

          {!exp ? (
            <Card className="p-6 text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-brand to-med text-white shadow-lift">
                <Sparkles className="size-6" />
              </div>
              <h2 className="mt-4 font-semibold">
                {doc.status === "FAILED" ? "The last explanation attempt failed" : "Understand this report in simple language"}
              </h2>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
                {doc.status === "FAILED"
                  ? "The AI service couldn't complete the explanation. Nothing was generated — you can safely retry."
                  : "CuraLoop AI explains what the report covers, what each test measures and terms used — without diagnosing."}
              </p>
              {doc.mimeType === "application/pdf" && !doc.extractedText && (
                <p className="mx-auto mt-3 flex max-w-sm items-start gap-1.5 text-left text-xs text-amber-700">
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                  No text could be extracted from this PDF (likely a scan). Upload a photo (JPG/PNG) for AI image reading.
                </p>
              )}
              {edit ? (
                <ActionButton action={generateExplanation.bind(null, doc.id)} variant="primary" className="mt-5">
                  <Sparkles className="size-4" /> {doc.status === "FAILED" ? "Retry explanation" : "Generate explanation"}
                </ActionButton>
              ) : (
                <p className="mt-4 text-xs text-muted">Only the patient or full-access caregivers can generate explanations.</p>
              )}
            </Card>
          ) : (
            <>
              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 font-semibold">
                    <Info className="size-4 text-brand" /> What is this report about?
                  </h2>
                  {edit && (
                    <ActionButton action={generateExplanation.bind(null, doc.id)} variant="ghost" className="h-8 px-2 text-xs">
                      Regenerate
                    </ActionButton>
                  )}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{exp.summary}</p>
              </Card>

              {exp.tests.length > 0 && (
                <Card className="p-5">
                  <h2 className="flex items-center gap-2 font-semibold"><FlaskConical className="size-4 text-brand" /> What each test measures</h2>
                  <ul className="mt-3 space-y-2.5">
                    {exp.tests.map((t, i) => (
                      <li key={i} className="text-sm"><span className="font-medium">{t.name}:</span> <span className="text-slate-700">{t.measures}</span></li>
                    ))}
                  </ul>
                </Card>
              )}

              {exp.values.length > 0 && (
                <Card className="overflow-hidden">
                  <div className="p-5 pb-3">
                    <h2 className="flex items-center gap-2 font-semibold"><ListChecks className="size-4 text-brand" /> Values mentioned in the report</h2>
                    <p className="text-xs text-muted">Shown exactly as written. CuraLoop does not judge whether values are normal.</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-left text-xs text-muted">
                        <tr><th className="px-5 py-2 font-medium">Test</th><th className="px-5 py-2 font-medium">Value</th><th className="px-5 py-2 font-medium">Reference range (as printed)</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {exp.values.map((v, i) => (
                          <tr key={i}><td className="px-5 py-2.5">{v.name}</td><td className="px-5 py-2.5 font-medium">{v.value}</td><td className="px-5 py-2.5 text-muted">{v.referenceRange || "—"}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {exp.terms.length > 0 && (
                <Card className="p-5">
                  <h2 className="flex items-center gap-2 font-semibold"><BookA className="size-4 text-brand" /> Medical terms explained</h2>
                  <dl className="mt-3 space-y-2.5">
                    {exp.terms.map((t, i) => (
                      <div key={i} className="text-sm"><dt className="inline font-medium">{t.term}</dt> — <dd className="inline text-slate-700">{t.meaning}</dd></div>
                    ))}
                  </dl>
                </Card>
              )}

              {exp.questions.length > 0 && (
                <Card className="border-teal-200 bg-brand-soft/60 p-5">
                  <h2 className="flex items-center gap-2 font-semibold text-brand-dark"><HelpCircle className="size-4" /> Questions to discuss with your doctor</h2>
                  <ul className="mt-3 list-inside list-disc space-y-1.5 text-sm text-slate-700">
                    {exp.questions.map((q, i) => <li key={i}>{q}</li>)}
                  </ul>
                </Card>
              )}

              {exp.unclear.length > 0 && (
                <Card className="border-amber-200 p-5">
                  <h2 className="flex items-center gap-2 font-semibold text-amber-800"><AlertCircle className="size-4" /> Unclear or missing information</h2>
                  <ul className="mt-3 list-inside list-disc space-y-1.5 text-sm text-slate-700">
                    {exp.unclear.map((q, i) => <li key={i}>{q}</li>)}
                  </ul>
                </Card>
              )}
              <p className="text-xs text-muted">Generated {fmtDateTime(doc.explanation!.updatedAt)} · model {doc.explanation!.model}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
