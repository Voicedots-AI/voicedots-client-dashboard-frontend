import { useMemo, useState } from "react";
import { MessageSquareText, Pencil, Plus, Save, Search, Trash2, X, Zap } from "lucide-react";
import { BTN, BTN_SECONDARY, CARD, Notice } from "@/components/comms/CommsKit";

/**
 * Frontend-only preview of the "Quick answers" knowledge base.
 * Approved question/answer pairs the assistant can answer directly (no
 * document search / extra LLM tokens). Not connected to a backend yet:
 * edits live in component state and reset on reload.
 */
type QA = { id: string; category: string; question: string; answer: string };

const DEMO: QA[] = [
  { id: "1", category: "About", question: "Where is DSCET located?", answer: "DSCET is on East Coast Road (ECR) at Poonjeri, Mamallapuram, Kanchipuram district, near Chennai \u2013 603104, Tamil Nadu. There is also a second campus in Tiruppur." },
  { id: "2", category: "About", question: "What is the full name of DSCET and who runs it?", answer: "DSCET stands for Dhanalakshmi Srinivasan College of Engineering and Technology. It is an autonomous institution managed by the Dhanalakshmi Srinivasan Health, Charitable and Educational Trust, which has over 10 years of experience in education." },
  { id: "3", category: "About", question: "When was DSCET established?", answer: "DSCET was established in 2001 with 3 UG programmes and 150 students. Today it offers 26 programmes (18 UG and 8 PG)." },
  { id: "4", category: "About", question: "Is DSCET an autonomous college?", answer: "Yes, DSCET is an autonomous institution, so it designs its own curriculum and runs its own examinations within university guidelines." },
  { id: "5", category: "Admission", question: "What is the TNEA counselling code for DSCET?", answer: "The TNEA counselling code for DSCET is 1322. Use it when filling your choices during TNEA counselling." },
  { id: "6", category: "Admission", question: "How can I apply for admission?", answer: "B.E./B.Tech admission is through TNEA counselling using code 1322. For management quota or any other admission queries, I can share the admission office contact so the team can guide you." },
  { id: "7", category: "Admission", question: "How many seats are available?", answer: "The official programmes table lists about 1,680 seats a year across all programmes. Seat numbers can change, so please confirm the current intake with the admission office." },
  { id: "8", category: "Courses", question: "Which courses does DSCET offer?", answer: "DSCET offers 18 UG and 8 PG programmes (26 in all). B.E. Mechatronics Engineering is the newest addition, from 2026. Tell me your interest and I can point you to the right branch." },
  { id: "9", category: "Courses", question: "Is Mechatronics available at DSCET?", answer: "Yes. B.E. Mechatronics Engineering was introduced in 2026 and is part of the current programme list." },
  { id: "10", category: "Placement", question: "Does DSCET provide placement support?", answer: "Yes. The placement cell trains students and brings companies to campus every year. For the latest recruiters and statistics, I can connect you with the placement office." },
  { id: "11", category: "Campus", question: "How big is the campus?", answer: "The built-up campus area is about 3,10,000 sq. ft." },
  { id: "12", category: "Campus", question: "Does DSCET have another campus?", answer: "Yes. DSCET has a second campus in Tiruppur: https://tiruppur.dscet.ac.in" },
];

const CATEGORIES = ["All", "About", "Admission", "Courses", "Placement", "Campus"];
const FIELD =
  "w-full rounded-xl border-0 bg-[#F8FBFF] px-3 py-2.5 text-[13px] text-[#0B1B3F] outline-none ring-1 ring-sky-100 transition focus:bg-white focus:ring-2 focus:ring-[#14B8A6] dark:bg-[#0A1328] dark:text-slate-200 dark:ring-white/10";

export default function KnowledgeQA() {
  const [items, setItems] = useState<QA[]>(DEMO);
  const [cat, setCat] = useState("All");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Omit<QA, "id">>({ category: "About", question: "", answer: "" });
  const [notice, setNotice] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => (cat === "All" || i.category === cat) && (!q || `${i.question} ${i.answer}`.toLowerCase().includes(q)));
  }, [items, cat, query]);

  const startNew = () => {
    setDraft({ category: cat === "All" ? "About" : cat, question: "", answer: "" });
    setEditing("new");
  };
  const startEdit = (i: QA) => {
    setDraft({ category: i.category, question: i.question, answer: i.answer });
    setEditing(i.id);
  };
  const save = () => {
    if (!draft.question.trim() || !draft.answer.trim()) return;
    if (editing === "new") setItems((p) => [{ id: String(Date.now()), ...draft }, ...p]);
    else setItems((p) => p.map((i) => (i.id === editing ? { ...i, ...draft } : i)));
    setEditing(null);
    setNotice("Saved (preview only — not connected to the assistant yet).");
  };

  return (
    <div className="space-y-5">
      <div>
        <div className={`${CARD} flex items-start gap-3 p-4 sm:p-5`}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#14B8A6] to-[#137EFD] text-white">
            <Zap size={17} />
          </span>
          <p className="text-[13px] leading-relaxed text-[#28395E] dark:text-slate-300">
            <span className="font-semibold text-[#0B1B3F] dark:text-white">Quick answers.</span> Add common questions with the exact answer you want. When a caller asks the same or a similar question, the assistant replies with your answer directly — faster, consistent, and without searching the documents again.
          </p>
        </div>
      </div>

      {notice && (
        <div>
          <Notice tone="success" onDismiss={() => setNotice("")}>{notice}</Notice>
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
                  <button type="button" onClick={save} disabled={!draft.question.trim() || !draft.answer.trim()} className={BTN}><Save size={14} /> Save</button>
                </div>
              </div>
            )}

            {shown.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-12 text-[13px] text-[#6B7A99] dark:text-slate-400">
                <MessageSquareText size={22} /> No matching questions.
              </div>
            ) : (
              shown.map((i) => (
                <article key={i.id} className="rounded-xl p-4 ring-1 ring-sky-100 dark:ring-white/[0.06]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="rounded-full bg-[#E6F7F5] px-2 py-0.5 text-[11px] font-medium text-[#0B7A6E] dark:bg-teal-500/10 dark:text-teal-200">{i.category}</span>
                      <h3 className="mt-2 text-[14px] font-semibold text-[#0B1B3F] dark:text-white">Q. {i.question}</h3>
                      <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-[#28395E] dark:text-slate-300">A. {i.answer}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button type="button" aria-label="Edit" onClick={() => startEdit(i)} className="rounded-lg p-2 text-[#6B7A99] hover:bg-[#EEF3FB] dark:hover:bg-white/[0.06]"><Pencil size={15} /></button>
                      <button type="button" aria-label="Delete" onClick={() => setItems((p) => p.filter((x) => x.id !== i.id))} className="rounded-lg p-2 text-[#6B7A99] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"><Trash2 size={15} /></button>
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
