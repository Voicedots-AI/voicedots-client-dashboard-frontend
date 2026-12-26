import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, MessageSquareText, Pencil, Plus, Save, Search, Trash2, Upload, X, Zap } from "lucide-react";
import { BTN, BTN_SECONDARY, CARD, Notice } from "@/components/comms/CommsKit";
import { quickAnswersAPI, type QuickAnswer, type QuickAnswerDraft } from "@/api/quickAnswers";

/**
 * Quick answers, in two lists. "Cache" holds questions picked up from calls;
 * "Main" holds what someone added from there, typed or imported.
 */
const CATEGORIES = ["All", "About", "Admission", "Courses", "Placement", "Campus", "General"];
const FIELD =
  "w-full rounded-xl border-0 bg-[#F8FBFF] px-3 py-2.5 text-[13px] text-[#0B1B3F] outline-none ring-1 ring-sky-100 transition focus:bg-white focus:ring-2 focus:ring-[#14B8A6] dark:bg-[#0A1328] dark:text-slate-200 dark:ring-white/10";

export default function KnowledgeQA() {
  const [items, setItems] = useState<QuickAnswer[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState<"approved" | "pending">("approved");
  const [cat, setCat] = useState("All");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<QuickAnswerDraft>({ category: "General", question: "", answer: "" });
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const fail = (error: unknown) => {
    const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
    setNotice({ tone: "error", text: typeof detail === "string" ? detail : "Something went wrong. Please try again." });
  };

  const load = useCallback(async () => {
    try {
      setItems(await quickAnswersAPI.list());
    } catch (error) {
      fail(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    // New calls show up without a refresh.
    const timer = window.setInterval(() => void load(), 30_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(
      (i) =>
        i.status === list &&
        (cat === "All" || i.category === cat) &&
        (!q || `${i.question} ${i.answer}`.toLowerCase().includes(q)),
    );
  }, [items, list, cat, query]);

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    try {
      const text = await action();
      await load();
      setNotice({ tone: "success", text });
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const startNew = () => {
    setDraft({ category: cat === "All" ? "General" : cat, question: "", answer: "" });
    setEditing("new");
  };
  const startEdit = (i: QuickAnswer) => {
    setDraft({ category: i.category, question: i.question, answer: i.answer });
    setEditing(i.id);
  };
  const save = () =>
    run(async () => {
      if (editing === "new") {
        await quickAnswersAPI.add(draft);
        setList("approved");
      }
      else if (editing) await quickAnswersAPI.update(editing, draft);
      setEditing(null);
      return "Saved.";
    });
  const importFile = (file: File) =>
    run(async () => {
      const { imported, skipped } = await quickAnswersAPI.importExcel(file);
      setList("approved");
      return `Imported ${imported} questions${skipped ? `, skipped ${skipped} incomplete rows` : ""}.`;
    });

  return (
    <div className="space-y-5">
      <div>
        <div className={`${CARD} flex items-start gap-3 p-4 sm:p-5`}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#14B8A6] to-[#137EFD] text-white">
            <Zap size={17} />
          </span>
          <p className="text-[13px] leading-relaxed text-[#28395E] dark:text-slate-300">
            <span className="font-semibold text-[#0B1B3F] dark:text-white">Quick answers.</span> Questions callers ask collect in Cache after each call. Check the answer, edit it if needed, and add it to Main. To import, use an Excel sheet with Question, Answer and (optionally) Category columns. The assistant does not answer from this list yet.
          </p>
        </div>
      </div>

      {notice && (
        <div>
          <Notice tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Notice>
        </div>
      )}

      <div>
        <section className={`${CARD} overflow-hidden`}>
          <div className="flex flex-wrap items-center gap-3 border-b border-sky-100 px-4 py-3 dark:border-white/[0.06] sm:px-5">
            <div className="relative min-w-[200px] flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7A99]" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search questions…" aria-label="Search questions" className={`${FIELD} pl-9`} />
            </div>
            <button type="button" onClick={startNew} className={BTN}>
              <Plus size={15} /> Add question
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className={BTN_SECONDARY}>
              <Upload size={14} /> Import Excel
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void importFile(file);
              }}
            />
          </div>

          <div className="flex gap-2 px-4 pt-3 sm:px-5" role="tablist">
            {([["approved", "Main"], ["pending", "Cache"]] as const).map(([value, label]) => (
              <button key={value} type="button" role="tab" aria-selected={list === value} onClick={() => setList(value)} className={list === value ? BTN : BTN_SECONDARY}>
                {label} ({items.filter((i) => i.status === value).length})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5 px-4 pt-3 sm:px-5">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
                  cat === c ? "bg-[#14B8A6] text-white" : "bg-[#EEF3FB] text-[#6B7A99] hover:bg-[#E2EAF7] dark:bg-white/[0.06] dark:text-slate-400"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="space-y-3 p-4 sm:p-5">
            {editing && (
              <div className="space-y-3 rounded-xl bg-[#F8FBFF] p-4 ring-1 ring-[#14B8A6]/40 dark:bg-[#0A1328]">
                <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} aria-label="Category" className={FIELD}>
                  {CATEGORIES.slice(1).map((c) => <option key={c}>{c}</option>)}
                </select>
                <input value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} placeholder="Question, e.g. What are the hostel fees?" aria-label="Question" className={FIELD} />
                <textarea value={draft.answer} onChange={(e) => setDraft({ ...draft, answer: e.target.value })} rows={4} placeholder="The answer the assistant should give" aria-label="Answer" className={`${FIELD} resize-y`} />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setEditing(null)} className={BTN_SECONDARY}><X size={14} /> Cancel</button>
                  <button type="button" onClick={save} disabled={busy || !draft.question.trim() || !draft.answer.trim()} className={BTN}><Save size={14} /> Save</button>
                </div>
              </div>
            )}

            {shown.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-12 text-[13px] text-[#6B7A99] dark:text-slate-400">
                <MessageSquareText size={22} /> {loading ? "Loading…" : "No matching questions."}
              </div>
            ) : (
              shown.map((i) => (
                <article key={i.id} className="rounded-xl p-4 ring-1 ring-sky-100 dark:ring-white/[0.06]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="rounded-full bg-[#E6F7F5] px-2 py-0.5 text-[11px] font-medium text-[#0B7A6E] dark:bg-teal-500/10 dark:text-teal-200">{i.category}</span>
                      {i.status === "pending" && <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">Not in Main</span>}
                      {i.status === "pending" && !i.supported && <span className="ml-1.5 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:bg-red-500/10 dark:text-red-200">Check: not verified against your documents</span>}
                      {i.times_asked > 0 && <span className="ml-1.5 text-[11px] text-[#6B7A99]">Asked {i.times_asked}×</span>}
                      <h3 className="mt-2 text-[14px] font-semibold text-[#0B1B3F] dark:text-white">Q. {i.question}</h3>
                      <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-[#28395E] dark:text-slate-300">A. {i.answer}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {i.status === "pending" && (
                        <button type="button" aria-label="Add to Main" title="Add to Main" disabled={busy} onClick={() => void run(async () => { await quickAnswersAPI.update(i.id, { status: "approved" }); return "Added to Main."; })} className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium text-[#0B7A6E] hover:bg-[#E6F7F5] dark:hover:bg-teal-500/10"><Check size={15} /> Add to Main</button>
                      )}
                      <button type="button" aria-label="Edit" onClick={() => startEdit(i)} className="rounded-lg p-2 text-[#6B7A99] hover:bg-[#EEF3FB] dark:hover:bg-white/[0.06]"><Pencil size={15} /></button>
                      <button type="button" aria-label="Delete" disabled={busy} onClick={() => void run(async () => { await quickAnswersAPI.remove(i.id); return "Removed."; })} className="rounded-lg p-2 text-[#6B7A99] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"><Trash2 size={15} /></button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
