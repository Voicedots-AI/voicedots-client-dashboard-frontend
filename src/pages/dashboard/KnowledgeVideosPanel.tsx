import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FileSpreadsheet, FileText, Film, Image, Loader2, Pencil, Trash2, Upload, X } from "lucide-react";
import knowledgeAPI, { videoSrc, type KnowledgeVideo, type MediaKind } from "@/api/knowledge";
import { BTN, BTN_DANGER, BTN_SECONDARY, CARD, CommsItem, EmptyState, INPUT, LABEL, Notice, Switch } from "@/components/comms/CommsKit";

type ApiError = { response?: { data?: { detail?: string } } };
const detail = (e: unknown) => (e as ApiError)?.response?.data?.detail;
const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;

const KINDS = {
  video: { one: "video", many: "videos", icon: Film, maxMb: 500, accept: "video/mp4,video/webm,video/quicktime",
    formats: "MP4, WebM or MOV", title: "Hostel tour", hint: "Hostel: rooms, rehna, stay, accommodation" },
  image: { one: "photo", many: "photos", icon: Image, maxMb: 15, accept: ".jpg,.jpeg,.png,.webp,.gif",
    formats: "JPG, PNG, WebP or GIF", title: "Campus photo", hint: "Show when someone asks to see the campus" },
  pdf: { one: "PDF", many: "PDFs", icon: FileText, maxMb: 50, accept: ".pdf",
    formats: "PDF (first 30 pages are shown)", title: "Admission brochure", hint: "Show when someone asks for the brochure" },
  sheet: { one: "Excel sheet", many: "Excel sheets", icon: FileSpreadsheet, maxMb: 10, accept: ".xlsx,.csv",
    formats: "Excel (.xlsx) or CSV", title: "Fee structure", hint: "Show when someone asks about fees" },
} as const;

export default function KnowledgeVideosPanel({ kind }: { kind: MediaKind }) {
  const info = KINDS[kind];
  const Icon = info.icon;
  const [videos, setVideos] = useState<KnowledgeVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [title, setTitle] = useState("");
  const [keywords, setKeywords] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<{ id: string; title: string; keywords: string; file: File | null } | null>(null);
  const [saving, setSaving] = useState(false);
  // Bumped after a file replace so the preview reloads instead of showing the cached video.
  const [revision, setRevision] = useState(0);

  const load = useCallback(async () => {
    try {
      setVideos((await knowledgeAPI.listVideos()).filter((v) => (v.kind ?? "video") === kind));
      setError("");
    } catch (e) {
      setError(detail(e) || `The ${info.many} couldn't be loaded.`);
    } finally {
      setLoading(false);
    }
  }, [kind, info.many]);
  useEffect(() => { void load(); }, [load]);

  const pick = (f: File | null) => {
    setFile(f);
    if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
  };

  const upload = async () => {
    if (!file || !title.trim()) return;
    if (file.size > info.maxMb * 1048576) { setError(`The file is larger than ${info.maxMb} MB.`); return; }
    setProgress(0); setError(""); setNotice("");
    try {
      await knowledgeAPI.uploadVideo(file, title.trim(), keywords.trim(), setProgress);
      setNotice("Uploaded. Your assistant can show it from the next call.");
      setTitle(""); setKeywords(""); setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      await load();
    } catch (e) {
      setError(detail(e) || "Upload failed. Please try again.");
    } finally {
      setProgress(null);
    }
  };

  const saveEdit = async () => {
    if (!editing || !editing.title.trim()) return;
    if (editing.file && editing.file.size > info.maxMb * 1048576) { setError(`The file is larger than ${info.maxMb} MB.`); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      await knowledgeAPI.updateVideo(editing.id, { title: editing.title.trim(), keywords: editing.keywords.trim() });
      if (editing.file) { await knowledgeAPI.replaceVideoFile(editing.id, editing.file); setRevision((r) => r + 1); }
      setEditing(null);
      setNotice("Saved. The assistant uses it from the next call.");
      await load();
    } catch (e) {
      setError(detail(e) || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (v: KnowledgeVideo, active: boolean) => {
    try { await knowledgeAPI.updateVideo(v.id, { active }); await load(); }
    catch (e) { setError(detail(e) || "Couldn't update it."); }
  };
  const remove = async (v: KnowledgeVideo) => {
    if (!window.confirm(`Delete "${v.title}"? The assistant will stop showing it.`)) return;
    try { await knowledgeAPI.deleteVideo(v.id); await load(); }
    catch (e) { setError(detail(e) || "Couldn't delete it."); }
  };

  return (
    <>
      {error && <CommsItem><Notice tone="error" onDismiss={() => setError("")}>{error}</Notice></CommsItem>}
      {notice && <CommsItem><Notice tone="success" onDismiss={() => setNotice("")}>{notice}</Notice></CommsItem>}

      <CommsItem className={`${CARD} p-5`}>
        <h2 className="text-[16px] font-semibold text-[#0B1B3F] dark:text-white">Upload {kind === "video" ? "a video" : kind === "image" ? "a photo" : kind === "pdf" ? "a PDF" : "an Excel sheet"}</h2>
        <p className="mt-0.5 text-[12px] text-[#6B7A99] dark:text-slate-400">
          When a visitor asks, the assistant shows the best match on screen. {info.formats}, up to {info.maxMb} MB.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className={LABEL}>Title
            <input className={INPUT} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder={info.title} />
          </label>
          <label className={LABEL}>When should the assistant show it? (short description)
            <textarea className={`${INPUT} resize-y`} rows={5} value={keywords} maxLength={2000} onChange={(e) => setKeywords(e.target.value)} placeholder={info.hint} />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input ref={fileInput} type="file" accept={info.accept} onChange={(e) => pick(e.target.files?.[0] ?? null)}
            className="text-[13px] text-[#28395E] file:mr-3 file:rounded-xl file:border-0 file:bg-[#EEF3FB] file:px-3.5 file:py-2 file:text-sm file:font-semibold dark:text-slate-300" />
          <button type="button" className={BTN} disabled={!file || !title.trim() || progress !== null} onClick={upload}>
            {progress !== null ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
            {progress !== null ? `Uploading ${progress}%` : `Upload ${info.one}`}
          </button>
        </div>
      </CommsItem>

      {loading ? (
        <div className={`${CARD} flex items-center justify-center gap-2 py-16 text-[13px] text-[#6B7A99]`}><Loader2 className="animate-spin" size={18} /> Loading {info.many}…</div>
      ) : videos.length === 0 ? (
        <CommsItem><EmptyState icon={Icon} tone="library" title={`No ${info.many} yet`} text={`Upload your first ${info.one} above.`} /></CommsItem>
      ) : (
        <CommsItem className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {videos.map((v) => (
            <article key={v.id} className={`${CARD} overflow-hidden`}>
              {kind === "video" ? (
                <video key={`${v.id}-${revision}`} src={`${videoSrc(v)}?r=${revision}`} controls preload="metadata" className="aspect-video w-full bg-black" />
              ) : !v.active ? (
                <div className="flex aspect-video w-full items-center justify-center bg-[#EEF3FB] text-[#6B7A99] dark:bg-slate-800"><Icon size={32} /></div>
              ) : kind === "image" ? (
                <img key={`${v.id}-${revision}`} src={`${videoSrc(v)}?r=${revision}`} alt={v.title} loading="lazy" className="aspect-video w-full bg-[#EEF3FB] object-contain dark:bg-slate-800" />
              ) : (
                <iframe key={`${v.id}-${revision}`} src={`${videoSrc(v)}/view?r=${revision}`} title={v.title} sandbox="" loading="lazy" className="aspect-video w-full border-0 bg-[#f5f3ff]" />
              )}
              <div className="space-y-2 p-4">
                <h3 className="truncate text-[14px] font-semibold text-[#0B1B3F] dark:text-white">{v.title}</h3>
                <p className="truncate text-[12px] text-[#6B7A99] dark:text-slate-400">{v.keywords || "No description"} · {mb(v.size_bytes)}</p>
                <div className="flex items-center justify-between">
                  <Switch checked={v.active} onChange={(a) => toggle(v, a)} label={v.active ? "Assistant can show it" : "Hidden"} />
                  <button type="button" className={BTN_SECONDARY} onClick={() => setEditing({ id: v.id, title: v.title, keywords: v.keywords, file: null })}><Pencil size={14} /> Edit</button>
                  <button type="button" className={BTN_DANGER} onClick={() => remove(v)}><Trash2 size={14} /> Delete</button>
                </div>
              </div>
            </article>
          ))}
        </CommsItem>
      )}

      {editing && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => { if (!saving) setEditing(null); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-knowledge-title"
            className={`${CARD} w-full max-w-lg p-5`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="edit-knowledge-title" className="text-[16px] font-semibold text-[#0B1B3F] dark:text-white">
                Edit {info.one}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                disabled={saving}
                onClick={() => setEditing(null)}
                className="rounded-lg p-1.5 text-[#6B7A99] transition hover:bg-[#F4F9FF] hover:text-[#0B1B3F] disabled:opacity-50 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <label className={LABEL}>Name
                <input className={INPUT} value={editing.title} maxLength={120} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
              </label>
              <label className={LABEL}>Description
                <textarea className={`${INPUT} resize-y`} rows={6} value={editing.keywords} maxLength={2000} placeholder={info.hint} onChange={(e) => setEditing({ ...editing, keywords: e.target.value })} />
              </label>
              <label className={LABEL}>Replace file (optional)
                <input type="file" accept={info.accept} className="mt-1 block w-full text-[12px] text-[#28395E] file:mr-3 file:rounded-xl file:border-0 file:bg-[#EEF3FB] file:px-3.5 file:py-2 file:text-sm file:font-semibold dark:text-slate-300" onChange={(e) => setEditing({ ...editing, file: e.target.files?.[0] ?? null })} />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className={BTN_SECONDARY} disabled={saving} onClick={() => setEditing(null)}>Cancel</button>
              <button type="button" className={BTN} disabled={saving || !editing.title.trim()} onClick={saveEdit}>
                {saving && <Loader2 size={14} className="animate-spin" />} Save
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
