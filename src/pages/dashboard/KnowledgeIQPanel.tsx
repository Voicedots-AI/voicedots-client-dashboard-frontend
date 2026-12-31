import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Activity, BarChart3, CheckSquare, CircleHelp, FileSpreadsheet, FileText, Image as ImageIcon, Layers, Loader2,
  PlayCircle, RefreshCw, Scale, Search, Sparkles, type LucideIcon,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import knowledgeAPI, { type KnowledgeDocument, type KnowledgeVideo } from "@/api/knowledge";
import knowledgeIQ, { type FindingStatus, type KnowledgeReport } from "@/api/knowledgeIQ";

const CARD = "rounded-2xl border border-violet-100 bg-white shadow-[0_6px_24px_-14px_rgba(109,40,217,0.35)] dark:border-white/[0.07] dark:bg-[#0F1A33]";
const INK = "text-[#1E1B4B] dark:text-slate-100";
const MUTED = "text-[#6B6B8F] dark:text-slate-400";
const BTN_MINI = "rounded-full px-2.5 py-1 text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-violet-600 disabled:opacity-50";
const DONUT = ["#5B21B6", "#7C3AED", "#A78BFA", "#C4B5FD", "#DDD6FE", "#4C1D95"];
const STATUSES: FindingStatus[] = ["Pending", "Approved", "In Review", "Scheduled", "Rejected"];
const DAY = 86_400_000;

const TONES: Record<string, string> = {
  High: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
  Outdated: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
  Medium: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  "Needs Review": "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  Low: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  "Up to date": "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
};

// Every type stays listed while empty. Uploaded media is typed by its MIME type.
const TYPES: [string, LucideIcon, string[]][] = [
  ["Text", FileText, ["txt", "md"]], ["PDF", FileText, ["pdf"]], ["Word", FileText, ["doc", "docx"]],
  ["Excel", FileSpreadsheet, ["xls", "xlsx", "sheet"]], ["Images", ImageIcon, ["png", "jpg", "jpeg", "image"]], ["Video", PlayCircle, ["video"]],
];

const mediaKind = (v: KnowledgeVideo) =>
  v.mime_type.startsWith("video/") ? "video" : v.mime_type.startsWith("image/") ? "image" : v.mime_type === "application/pdf" ? "pdf" : "sheet";
const titleOf = (filename: string) => filename.replace(/\.[^.]+$/, "").replace(/^[a-z0-9]+_/i, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const shortDate = (value: string, year = false) => new Date(value).toLocaleDateString("en-US", { month: "short", day: "2-digit", ...(year ? { year: "numeric" } : {}) });
const Pill = ({ children }: { children: string }) => <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${TONES[children] ?? ""}`}>{children}</span>;

function Panel({ id, title, icon: Icon, action, className = "", children }: { id?: string; title: string; icon: LucideIcon; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={`${CARD} min-w-0 scroll-mt-4 p-4 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className={`flex items-center gap-2 text-[14px] font-semibold ${INK}`}><Icon size={17} className="text-violet-600 dark:text-violet-300" />{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Table({ head, rows, empty }: { head: string[]; rows: ReactNode[][]; empty: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[12px]">
        <thead><tr>{head.map((h) => <th key={h} className={`px-1.5 pb-2 text-[11px] font-medium ${MUTED}`}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.length ? rows.map((r, i) => (
            <tr key={i} className="border-t border-violet-50 dark:border-white/[0.05]">
              {r.map((c, j) => <td key={j} className={`px-1.5 py-2 align-top ${INK}`}>{c}</td>)}
            </tr>
          )) : <tr><td colSpan={head.length} className={`py-6 text-center ${MUTED}`}>{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

// Groups the daily counts into weeks starting Monday.
function weekly(daily: KnowledgeReport["daily"]) {
  const weeks = new Map<string, { day: string; unanswered: number; partial: number }>();
  for (const d of daily) {
    const date = new Date(`${d.day}T00:00:00Z`);
    const monday = new Date(date.getTime() - ((date.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);
    const week = weeks.get(monday) ?? { day: monday, unanswered: 0, partial: 0 };
    week.unanswered += d.unanswered;
    week.partial += d.partial;
    weeks.set(monday, week);
  }
  return [...weeks.values()];
}

type Loaded = { report: KnowledgeReport; documents: KnowledgeDocument[]; videos: KnowledgeVideo[]; now: number };

export default function KnowledgeIQPanel({ onDocuments }: { onDocuments: (documents: KnowledgeDocument[]) => void }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [range, setRange] = useState<"Daily" | "Weekly">("Weekly");

  const load = useCallback(async () => {
    try {
      const [report, videos, { documents }] = await Promise.all([knowledgeIQ.report(7), knowledgeAPI.listVideos(), knowledgeAPI.listDocuments()]);
      onDocuments(documents);
      setData({ report, documents, videos, now: Date.now() });
      setError("");
    } catch {
      setError("KnowledgeIQ couldn't be loaded. Please try again.");
    }
  }, [onDocuments]);

  const running = data?.report.run?.status === "running";
  const waitingCalls = (data?.report.queue.pending ?? 0) > 0;
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const refresh = () => { if (!document.hidden) void load(); };
    const timer = window.setInterval(refresh, running ? 4000 : waitingCalls ? 15000 : 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [running, waitingCalls, load]);

  const call = async (work: () => Promise<unknown>, failure: string) => {
    setBusy(true);
    try {
      await work();
      await load();
    } catch {
      setError(failure);
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return (
      <div className={`${CARD} flex items-center justify-center gap-3 py-24 text-[13px] ${MUTED}`}>
        {error ? <>{error}<button type="button" onClick={() => void load()} className={`${BTN_MINI} bg-violet-600 text-white`}>Retry</button></>
          : <><Loader2 size={20} className="animate-spin text-violet-600" /> Loading KnowledgeIQ…</>}
      </div>
    );
  }

  const { report, documents, videos, now } = data;
  const analysed = report.calls_analysed > 0;
  const match = (...values: string[]) => values.join(" ").toLowerCase().includes(query.trim().toLowerCase());
  const ageOf = (date: string | null) => (date ? (now - new Date(date).getTime()) / DAY : 0);

  const assets = [
    ...documents.map((d) => ({ ext: d.filename.split(".").pop()!.toLowerCase(), age: ageOf(d.updated_at) })),
    ...videos.map((v) => ({ ext: mediaKind(v), age: ageOf(v.created_at) })),
  ];
  const sources = TYPES.map(([name, icon, extensions]) => {
    const ages = assets.filter((a) => extensions.includes(a.ext)).map((a) => a.age);
    return {
      name, icon, count: ages.length,
      age: ages.length ? `${(ages.reduce((a, b) => a + b, 0) / ages.length / 30.4).toFixed(1)} mo` : "—",
      fresh: ages.length ? Math.round((ages.filter((a) => a <= 183).length / ages.length) * 100) : 0,
    };
  });

  const videoText = videos.filter((v) => v.active && mediaKind(v) === "video").map((v) => `${v.title} ${v.keywords}`.toLowerCase());
  const gaps = report.topics.filter((t) => !videoText.some((v) => v.includes(t.topic.toLowerCase())));
  const aged = documents.map((d) => {
    const age = ageOf(d.updated_at);
    return { ...d, status: age > 365 ? "Outdated" : age > 183 ? "Needs Review" : "Up to date" };
  });
  const open = report.findings.filter((f) => f.status !== "Rejected");
  const conflicts = open.filter((f) => f.type === "conflict");
  const stale = new Set([
    ...aged.filter((d) => d.status !== "Up to date").map((d) => d.filename),
    ...open.filter((f) => f.type === "outdated").flatMap((f) => f.evidence.map((e) => e.document)),
  ]);
  const asked = report.questions.answered + report.questions.partial + report.questions.unanswered;
  // A score or a zero is only meaningful once the AI has actually read the documents.
  const checked = report.documents_checked;
  const health = !checked ? null : Math.max(0, Math.round(100 - open.length * 5 - stale.size * 4 - (asked ? (report.questions.unanswered / asked) * 30 : 0)));
  const count = (status: FindingStatus) => report.findings.filter((f) => f.status === status).length;
  const n = (value: number) => (analysed ? value.toLocaleString("en-US") : "—");

  const kpis: [string, string, LucideIcon][] = [
    ["Total Knowledge Assets", String(assets.length), Layers],
    ["Unanswered Questions", n(report.questions.unanswered), CircleHelp],
    ["Outdated Documents", String(stale.size), RefreshCw],
    ["Conflicting Sources", checked ? String(conflicts.length) : "—", Scale],
    ["Missing Video Coverage", n(gaps.length), PlayCircle],
    ["Knowledge Health Score", health === null ? "—" : `${health}/100`, Activity],
  ];
  const points = (range === "Daily" ? report.daily.slice(-14) : weekly(report.daily)).map((d) => ({ ...d, label: shortDate(d.day) }));
  const maxAsked = Math.max(1, ...report.topics.map((t) => t.asked));
  const waiting = analysed ? "Nothing found." : "No call reports yet.";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" disabled={busy || running || !report.enabled} onClick={() => void call(knowledgeIQ.analyze, "The analysis couldn't be started.")}
            className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-violet-700 disabled:opacity-60">
            {running ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}{running ? "Analyzing…" : "Analyze now"}
          </button>
          <p className={`text-[12px] ${MUTED}`} role="status">
            {report.enabled ? `${report.calls_analysed} calls reported in the last ${report.window_days} days` : "KnowledgeIQ is not switched on for this account yet"}
            {report.latest_report ? ` · latest ${new Date(report.latest_report).toLocaleString()}` : ""}
            {report.queue.pending ? ` · ${report.queue.pending} waiting` : ""}
            {report.queue.failed ? ` · ${report.queue.failed} failed (Analyze now retries them)` : ""}
            {report.tokens.input ? ` · ${(report.tokens.input + report.tokens.output).toLocaleString("en-US")} AI tokens used` : ""}
          </p>
        </div>
        <label className={`${CARD} flex items-center gap-2 px-3 py-2`}>
          <Search size={15} className={MUTED} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search knowledge, documents…" className={`w-56 bg-transparent text-[13px] outline-none ${INK}`} />
        </label>
      </div>
      {(error || report.run?.status === "failed") && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2 text-[12px] text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">{error || report.run?.error}</p>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {kpis.map(([label, value, Icon]) => (
          <div key={label} className={`${CARD} p-3`}>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200"><Icon size={18} /></span>
              <span className={`text-[12px] font-medium leading-tight ${INK}`}>{label}</span>
            </div>
            <p className={`mt-2 text-[24px] font-bold ${INK}`}>{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Knowledge Health Overview" icon={Activity}>
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative h-40 w-40 shrink-0">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={sources.filter((s) => s.count)} dataKey="count" nameKey="name" innerRadius={54} outerRadius={76} stroke="none">
                    {sources.filter((s) => s.count).map((s, i) => <Cell key={s.name} fill={DONUT[i]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-[22px] font-bold ${INK}`}>{health ?? "—"}</span>
                <span className={`text-[11px] ${MUTED}`}>Health</span>
              </div>
            </div>
            <ul className="min-w-[140px] flex-1 space-y-2">
              {sources.map(({ name, icon: Icon, count: files }) => (
                <li key={name} className={`flex items-center gap-2 text-[12px] ${INK}`}><Icon size={14} className={MUTED} /><span className="flex-1">{name}</span><span className="font-semibold">{files}</span></li>
              ))}
            </ul>
          </div>
        </Panel>

        <Panel title="Unanswered Questions Trend" icon={BarChart3} action={
          <div className="flex rounded-full bg-violet-50 p-0.5 dark:bg-white/[0.06]">
            {(["Daily", "Weekly"] as const).map((r) => (
              <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)} className={`${BTN_MINI} ${range === r ? "bg-violet-600 text-white" : MUTED}`}>{r}</button>
            ))}
          </div>
        }>
          {points.length ? (
            <div className="h-52">
              <ResponsiveContainer>
                <BarChart data={points} margin={{ top: 8, right: 0, left: -22, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#8B5CF6" strokeOpacity={0.12} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{ fill: "rgba(139,92,246,0.08)" }} />
                  <Legend verticalAlign="top" iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="unanswered" name="Unanswered" stackId="q" fill="#7C3AED" />
                  <Bar dataKey="partial" name="Partially Answered" stackId="q" fill="#C4B5FD" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <p className={`py-16 text-center text-[12px] ${MUTED}`}>{waiting}</p>}
        </Panel>

        <Panel title="Source Freshness Analysis" icon={Layers}>
          <Table empty={waiting} head={["Source Type", "Avg. Age", "Freshness (≤ 6 mo)"]} rows={sources.map(({ name, icon: Icon, count: files, age, fresh }) => [
            <span className="flex items-center gap-2"><Icon size={15} className="text-violet-600" />{name}</span>, age,
            files ? `${fresh}%` : <span className={MUTED}>No files yet</span>,
          ])} />
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Conflict Detection Center" icon={Scale}>
          <Table empty={waiting} head={["Topic", "What the documents say", "Severity"]}
            rows={conflicts.filter((f) => match(f.title, f.detail)).map((f) => [
              f.title,
              <ul className="space-y-1">{f.evidence.map((e, i) => <li key={i}><span className={MUTED}>{e.document}:</span> “{e.quote}”</li>)}</ul>,
              <Pill>{f.severity}</Pill>,
            ])} />
        </Panel>
        <Panel title="Outdated Content Monitor" icon={RefreshCw}>
          <Table empty="No documents." head={["Document", "Last Updated", "Status"]}
            rows={aged.filter((d) => match(d.filename)).map((d) => [
              <span className="break-all">{d.filename}</span>, d.updated_at ? shortDate(d.updated_at, true) : "—",
              <Pill>{stale.has(d.filename) && d.status === "Up to date" ? "Needs Review" : d.status}</Pill>,
            ])} />
        </Panel>
        <Panel title="Unanswered Questions" icon={CircleHelp}>
          <Table empty={waiting} head={["Question", "Topic", "Asked on"]}
            rows={report.unanswered.filter((q) => match(q.question, q.topic)).map((q) => [
              q.question, q.topic, shortDate(q.called_at),
            ])} />
        </Panel>
        <Panel title="Missing Video Coverage" icon={PlayCircle}>
          <Table empty={waiting} head={["Topic Without a Video", "Times Asked", "Not Fully Answered"]}
            rows={gaps.filter((t) => match(t.topic)).map((t) => [t.topic, t.asked, t.not_fully_answered])} />
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="AI Recommendations & Approval Queue" icon={Sparkles} className="xl:col-span-2">
          <Table empty={waiting} head={["Suggested Action", "Impact", "Decision"]}
            rows={report.findings.filter((f) => match(f.title, f.detail)).map((f) => [
              <><p className="font-semibold">{f.type === "conflict" ? "Resolve conflict" : f.type === "gap" ? "Add to knowledge base" : "Update"}: {f.title}</p><p className={MUTED}>{f.detail}</p></>,
              <Pill>{f.severity}</Pill>,
              f.status === "Pending" ? (
                <span className="flex gap-1.5">
                  {(["Approved", "Rejected"] as const).map((s) => (
                    <button key={s} type="button" disabled={busy} onClick={() => void call(() => knowledgeIQ.decide(f.id, s), "Your decision couldn't be saved.")}
                      className={`${BTN_MINI} ${s === "Approved" ? "bg-emerald-100 text-emerald-700" : "bg-rose-50 text-rose-600"}`}>{s === "Approved" ? "Approve" : "Reject"}</button>
                  ))}
                </span>
              ) : (
                <select aria-label="Status" disabled={busy} value={f.status} onChange={(e) => void call(() => knowledgeIQ.decide(f.id, e.target.value as FindingStatus), "Your decision couldn't be saved.")}
                  className="rounded-full bg-violet-50 px-2 py-1 text-[11px] font-semibold text-violet-700 outline-none">
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              ),
            ])} />
          <p className={`mt-2 text-[11px] ${MUTED}`}>Approving records your decision. Edit the document itself under Documents &amp; Videos.</p>
        </Panel>
        <Panel title="Admin Approval Workflow" icon={CheckSquare}>
          <div className="grid grid-cols-3 gap-2">
            {(["Pending", "In Review", "Scheduled"] as const).map((s) => (
              <div key={s} className="rounded-xl bg-violet-50 p-2 text-center dark:bg-white/[0.05]">
                <p className={`text-[20px] font-bold ${INK}`}>{count(s)}</p><p className={`text-[11px] ${MUTED}`}>{s}</p>
              </div>
            ))}
          </div>
          <p className={`mb-1 mt-3 text-[12px] font-semibold ${INK}`}>Audit Log</p>
          {report.audit.length ? (
            <ul className={`max-h-48 space-y-1 overflow-y-auto text-[12px] ${INK}`}>
              {report.audit.map((a, i) => <li key={i}><span className={MUTED}>{new Date(a.created_at).toLocaleString()}</span> — {a.status}: {a.title}</li>)}
            </ul>
          ) : <p className={`text-[12px] ${MUTED}`}>No decisions yet.</p>}
        </Panel>
      </div>

      <Panel title="Top Asked Topics" icon={BarChart3}>
        {report.topics.length ? (
          <ol className="space-y-2.5">
            {report.topics.map((t) => (
              <li key={t.topic} className={`flex items-center gap-3 text-[12px] ${INK}`}>
                <span className="w-40 shrink-0 truncate">{t.topic}</span>
                <span className="flex-1"><span className="block h-2.5 rounded-r bg-violet-600" style={{ width: `${(t.asked / maxAsked) * 100}%` }} /></span>
                <span className="w-10 text-right font-semibold">{t.asked}</span>
              </li>
            ))}
          </ol>
        ) : <p className={`text-[12px] ${MUTED}`}>{documents.length ? waiting : "Add documents first."}</p>}
        {report.topics.length === 0 && documents.length > 0 && <p className={`mt-1 text-[11px] ${MUTED}`}>Documents ready: {documents.map((d) => titleOf(d.filename)).join(", ")}</p>}
      </Panel>
    </div>
  );
}
