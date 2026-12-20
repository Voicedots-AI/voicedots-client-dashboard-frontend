import { useEffect, useState } from "react";
import { Loader2, Paperclip, X } from "lucide-react";
import emailApi, { type EmailTemplate } from "@/api/emailApi";
import { apiErrorDetail } from "@/lib/apiError";
import type { Lead } from "@/types/lead.types";

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.jpg,.jpeg,.png";

/** Send a saved email template, with optional documents, to one lead through the college's verified sender. */
export default function LeadEmailDialog({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [college, setCollege] = useState("");
  const [versionId, setVersionId] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    Promise.all([emailApi.templates(), emailApi.capabilities().catch(() => null)])
      .then(([t, c]) => { setTemplates(t.filter(x => x.current_version_id)); setCollege(c?.organization?.name || ""); })
      .catch(e => setError(apiErrorDetail(e) || "Email templates could not be loaded."))
      .finally(() => setLoading(false));
  }, []);

  function addFiles(list: FileList | null) {
    const picked = Array.from(list || []);
    const tooBig = picked.find(f => f.size > MAX_FILE_BYTES);
    if (tooBig) { setError(`${tooBig.name} is larger than 25 MB.`); return; }
    setError("");
    setFiles(current => [...current, ...picked].slice(0, 10));
  }

  async function send() {
    if (!lead.email || !versionId || busy) return;
    setBusy(true); setError("");
    try {
      const uploaded = await Promise.all(files.map(file => emailApi.uploadAttachment(file)));
      const variables = { name: lead.name || "there", email: lead.email, phone: lead.mobile || lead.phone || "", college, course: "" };
      const result = await emailApi.send({ to: [lead.email], subject: "", template_version_id: versionId, variables,
        attachment_ids: uploaded.map(x => x.id), idempotency_key: crypto.randomUUID() });
      setDone(`Email queued for ${lead.email}${result?.sender_email ? ` from ${result.sender_email}` : ""}.`);
    } catch (e) {
      setError(apiErrorDetail(e) || (e as Error).message || "The email could not be queued.");
    } finally { setBusy(false); }
  }

  return (
    <div className="absolute inset-0 z-[70] flex items-center justify-center bg-black/40 p-4">
      <div role="dialog" aria-label="Send email" className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl dark:bg-slate-900 dark:text-slate-100">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-semibold">Send email</h3>
          <button onClick={onClose} aria-label="Close" className="p-1 text-gray-400 hover:text-gray-700"><X size={18} /></button>
        </div>
        <p className="text-sm text-gray-600 dark:text-slate-300">{lead.name || "Lead"} · <span className="font-medium">{lead.email}</span></p>
        {loading ? <p className="mt-3 text-sm text-gray-500"><Loader2 size={14} className="mr-1 inline animate-spin" />Loading templates…</p> : <>
          <label className="mt-3 block text-sm">Template
            <select aria-label="Email template" value={versionId} onChange={e => setVersionId(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              <option value="">{templates.length ? "Choose a template" : "No templates yet"}</option>
              {templates.map(t => <option key={t.id} value={t.current_version_id}>{t.name}</option>)}
            </select>
          </label>
          <label className="mt-3 flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-sm text-gray-600 hover:border-indigo-400 dark:border-slate-700 dark:text-slate-300">
            <Paperclip size={14} /> Attach documents <span className="text-xs text-gray-400">(optional, up to 25 MB each)</span>
            <input aria-label="Attach documents" type="file" multiple accept={ACCEPT} className="sr-only" onChange={e => { addFiles(e.target.files); e.target.value = ""; }} />
          </label>
          {files.length > 0 && <ul className="mt-2 space-y-1 text-xs">
            {files.map((f, i) => <li key={`${f.name}-${i}`} className="flex items-center justify-between rounded bg-gray-50 px-2 py-1 dark:bg-slate-800">
              <span className="truncate">{f.name}</span>
              <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(list => list.filter((_, j) => j !== i))} className="ml-2 text-gray-400 hover:text-red-600"><X size={12} /></button>
            </li>)}
          </ul>}
        </>}
        {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
        {done && <p role="status" className="mt-3 text-sm text-emerald-700">{done}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-lg border px-3 py-2 text-sm">Close</button>
          <button onClick={() => void send()} disabled={loading || busy || !versionId || !!done} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white disabled:opacity-50">{busy ? "Sending…" : "Send email"}</button>
        </div>
      </div>
    </div>
  );
}
