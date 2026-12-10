import { useCallback, useEffect, useRef, useState } from "react";
import { Film, Loader2, Pencil, Trash2, Upload } from "lucide-react";
import knowledgeAPI, { videoSrc, type KnowledgeVideo } from "@/api/knowledge";
import { BTN, BTN_DANGER, BTN_SECONDARY, CARD, CommsItem, EmptyState, INPUT, LABEL, Notice, Switch } from "@/components/comms/CommsKit";

const MAX_MB = 100;
type ApiError = { response?: { data?: { detail?: string } } };
const detail = (e: unknown) => (e as ApiError)?.response?.data?.detail;
const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;
const HINT = "Hostel: rooms, beds, rehna, rukna, stay, accommodation";

export default function KnowledgeVideosPanel() {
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
      setVideos(await knowledgeAPI.listVideos());
      setError("");
    } catch (e) {
      setError(detail(e) || "Videos couldn't be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const pick = (f: File | null) => {
    setFile(f);
    if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
  };

  const upload = async () => {
    if (!file || !title.trim()) return;
    if (file.size > MAX_MB * 1048576) { setError(`Video is larger than ${MAX_MB} MB.`); return; }
    setProgress(0); setError(""); setNotice("");
    try {
      await knowledgeAPI.uploadVideo(file, title.trim(), keywords.trim(), setProgress);
      setNotice("Video uploaded. Your assistant can play it now when a visitor asks.");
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
    if (editing.file && editing.file.size > MAX_MB * 1048576) { setError(`Video is larger than ${MAX_MB} MB.`); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      await knowledgeAPI.updateVideo(editing.id, { title: editing.title.trim(), keywords: editing.keywords.trim() });
      if (editing.file) { await knowledgeAPI.replaceVideoFile(editing.id, editing.file); setRevision((r) => r + 1); }
      setEditing(null);
      setNotice("Saved. The assistant uses it from the next call.");
      await load();
    } catch (e) {
      setError(detail(e) || "Couldn't save the video.");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (v: KnowledgeVideo, active: boolean) => {
    try { await knowledgeAPI.updateVideo(v.id, { active }); await load(); }
    catch (e) { setError(detail(e) || "Couldn't update the video."); }
  };
  const remove = async (v: KnowledgeVideo) => {
    if (!window.confirm(`Delete "${v.title}"? The assistant will stop playing it.`)) return;
    try { await knowledgeAPI.deleteVideo(v.id); await load(); }
    catch (e) { setError(detail(e) || "Couldn't delete the video."); }
  };

  return (
    <>
      {error && <CommsItem><Notice tone="error" onDismiss={() => setError("")}>{error}</Notice></CommsItem>}
      {notice && <CommsItem><Notice tone="success" onDismiss={() => setNotice("")}>{notice}</Notice></CommsItem>}

      <CommsItem className={`${CARD} p-5`}>
        <h2 className="text-[16px] font-semibold text-[#0B1B3F] dark:text-white">Upload a video</h2>
        <p className="mt-0.5 text-[12px] text-[#6B7A99] dark:text-slate-400">
          When a visitor says “show me the hostel video”, the assistant plays the best matching video on screen. MP4, WebM or MOV, up to {MAX_MB} MB.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className={LABEL}>Title
            <input className={INPUT} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Hostel tour" />
          </label>
          <label className={LABEL}>Description (what the video shows, and words visitors might say)
            <textarea className={`${INPUT} resize-none`} rows={2} value={keywords} maxLength={500} onChange={(e) => setKeywords(e.target.value)} placeholder={HINT} />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input ref={fileInput} type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(e) => pick(e.target.files?.[0] ?? null)}
            className="text-[13px] text-[#28395E] file:mr-3 file:rounded-xl file:border-0 file:bg-[#EEF3FB] file:px-3.5 file:py-2 file:text-sm file:font-semibold dark:text-slate-300" />
          <button type="button" className={BTN} disabled={!file || !title.trim() || progress !== null} onClick={upload}>
            {progress !== null ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
            {progress !== null ? `Uploading ${progress}%` : "Upload video"}
          </button>
        </div>
      </CommsItem>

      {loading ? (
        <div className={`${CARD} flex items-center justify-center gap-2 py-16 text-[13px] text-[#6B7A99]`}><Loader2 className="animate-spin" size={18} /> Loading videos…</div>
      ) : videos.length === 0 ? (
        <CommsItem><EmptyState icon={Film} tone="library" title="No videos yet" text="Upload your first video above, for example a hostel or campus tour." /></CommsItem>
      ) : (
        <CommsItem className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {videos.map((v) => (
            <article key={v.id} className={`${CARD} overflow-hidden`}>
              <video key={`${v.id}-${revision}`} src={`${videoSrc(v)}?r=${revision}`} controls preload="metadata" className="aspect-video w-full bg-black" />
              {editing?.id === v.id ? (
                <div className="space-y-3 p-4">
                  <label className={LABEL}>Name
                    <input className={INPUT} value={editing.title} maxLength={120} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
                  </label>
                  <label className={LABEL}>Description
                    <textarea className={`${INPUT} resize-none`} rows={3} value={editing.keywords} maxLength={500} placeholder={HINT} onChange={(e) => setEditing({ ...editing, keywords: e.target.value })} />
                  </label>
                  <label className={LABEL}>Replace video (optional)
                    <input type="file" accept="video/mp4,video/webm,video/quicktime" className="mt-1 block w-full text-[12px]" onChange={(e) => setEditing({ ...editing, file: e.target.files?.[0] ?? null })} />
                  </label>
                  <div className="flex gap-2">
                    <button type="button" className={BTN} disabled={saving || !editing.title.trim()} onClick={saveEdit}>
                      {saving && <Loader2 size={14} className="animate-spin" />} Save
                    </button>
                    <button type="button" className={BTN_SECONDARY} disabled={saving} onClick={() => setEditing(null)}>Cancel</button>
                  </div>
                </div>
              ) : (
              <div className="space-y-2 p-4">
                <h3 className="truncate text-[14px] font-semibold text-[#0B1B3F] dark:text-white">{v.title}</h3>
                <p className="truncate text-[12px] text-[#6B7A99] dark:text-slate-400">{v.keywords || "No description"} · {mb(v.size_bytes)}</p>
                <div className="flex items-center justify-between">
                  <Switch checked={v.active} onChange={(a) => toggle(v, a)} label={v.active ? "Playable by assistant" : "Hidden"} />
                  <button type="button" className={BTN_SECONDARY} onClick={() => setEditing({ id: v.id, title: v.title, keywords: v.keywords, file: null })}><Pencil size={14} /> Edit</button>
                  <button type="button" className={BTN_DANGER} onClick={() => remove(v)}><Trash2 size={14} /> Delete</button>
                </div>
              </div>
              )}
            </article>
          ))}
        </CommsItem>
      )}
    </>
  );
}
