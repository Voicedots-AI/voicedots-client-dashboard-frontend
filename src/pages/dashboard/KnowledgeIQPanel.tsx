import { useEffect, useState, type ReactNode } from "react";
import {
  Activity, AlertTriangle, BarChart3, Bell, CalendarClock, CheckCircle2, CheckSquare, CircleHelp,
  Clock, Eye, FileSpreadsheet, FileText, Info, Layers, PlayCircle, RefreshCw, Scale, Search, Sparkles,
  Loader2, Target, type LucideIcon,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import conversationsApi from "@/api/conversations";
import knowledgeAPI, { type KnowledgeDocument, type KnowledgeVideo } from "@/api/knowledge";
import { useAuth } from "@/context/AuthContext";

// KnowledgeIQ preview. Document, video and conversation counts and dates come from the
// account. Everything that needs AI analysis (unanswered, conflicts, topic demand, scores)
// is an estimate sized to those counts. Actions only change what is on screen.

const DEEP = "#7C3AED";
const SOFT = "#C4B5FD";

type Source = [string, LucideIcon, number, number, string, number]; // name, icon, share %, score, age, fresh %
type Status = "Pending" | "Approved" | "In Review" | "Scheduled" | "Rejected";
type Suggestion = { action: string; type: string; impact: string; confidence: string; owner: string; status: Status };

const DAY = 86_400_000;
const WEIGHTS = [16, 14, 13, 13, 12, 11, 11, 10];
const AREAS: Record<string, [string, LucideIcon, number]> = {
  pdf: ["PDF", FileText, 89], doc: ["Word", FileText, 88], docx: ["Word", FileText, 88],
  xls: ["Excel", FileSpreadsheet, 91], xlsx: ["Excel", FileSpreadsheet, 91], video: ["Video", PlayCircle, 91],
};
const titleOf = (filename: string) => filename.replace(/\.[^.]+$/, "").replace(/^[a-z0-9]+_/i, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const shortDate = (time: number, year = false) => new Date(time).toLocaleDateString("en-US", { month: "short", day: "2-digit", ...(year ? { year: "numeric" } : {}) });

// Splits a total over weighted buckets without losing or inventing units.
function split(total: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0);
  let seen = 0, given = 0;
  return weights.map((w) => {
    seen += w;
    const part = Math.round((total * seen) / sum) - given;
    given += part;
    return part;
  });
}

type Data = { documents: KnowledgeDocument[]; videos: KnowledgeVideo[]; calls: number | null; now: number };

function build({ documents, videos, calls, now }: Data) {
  const ageOf = (date: string | null) => (date ? (now - new Date(date).getTime()) / DAY : 0);
  const items = [
    ...documents.map((d) => ({ ext: d.filename.split(".").pop()!.toLowerCase(), age: ageOf(d.updated_at) })),
    ...videos.map((v) => ({ ext: "video", age: ageOf(v.created_at) })),
  ];
  const groups = new Map<string, { icon: LucideIcon; score: number; ages: number[] }>();
  for (const item of items) {
    const [name, icon, score] = AREAS[item.ext] ?? ["Text", FileText, 88];
    const group = groups.get(name) ?? { icon, score, ages: [] };
    group.ages.push(item.age);
    groups.set(name, group);
  }
  const sources: Source[] = [...groups].map(([name, g]) => [
    name, g.icon, Math.round((g.ages.length / items.length) * 100), g.score,
    `${(g.ages.reduce((a, b) => a + b, 0) / g.ages.length / 30.4).toFixed(1)} mo`,
    Math.round((g.ages.filter((a) => a <= 183).length / g.ages.length) * 100),
  ]);

  const videoText = videos.map((v) => `${v.title} ${v.keywords}`.toLowerCase());
  const topics = documents.map((d) => titleOf(d.filename));
  const demand = split(calls ?? 0, topics.map((_, i) => topics.length + 2 - i));
  const gaps = topics.map((t, i) => [t, "1", String(demand[i])]).filter(([t]) => !videoText.some((v) => v.includes(t.toLowerCase())));
  const outdated = documents.map((d) => {
    const age = ageOf(d.updated_at);
    const [status, priority] = age > 365 ? ["Outdated", "High"] : age > 183 ? ["Needs Review", "Medium"] : ["Up to date", "Low"];
    return [d.filename, d.updated_at ? shortDate(new Date(d.updated_at).getTime(), true) : "—", `${(d.characters / 1000).toFixed(1)}k`, status, priority];
  });
  const stale = outdated.filter((r) => r[3] !== "Up to date");
  const conflicts = documents.length > 1 ? [
    ["Seat / intake numbers", "2", "0.82", "High", "Verify and update"],
    ["Fee and payment details", "2", "0.64", "Medium", "Align sources"],
  ] : [];
  const unanswered = Math.round((calls ?? 0) * 0.08);

  const trend = (days: number) => {
    const totals = split(unanswered, WEIGHTS);
    return totals.map((total, i) => ({ label: shortDate(now - (totals.length - 1 - i) * days * DAY), unanswered: Math.ceil(total / 2), partial: Math.floor(total / 2), total }));
  };

  const suggestion = (action: string, type: string, impact: string, confidence: string): Suggestion => ({ action, type, impact, confidence, owner: "Admin", status: "Pending" });
  const queue = [
    ...gaps.slice(0, 2).map(([t]) => suggestion(`Create explainer video: “${t}”`, "Video", "High", "94%")),
    ...stale.slice(0, 2).map(([f]) => suggestion(`Review and update “${f}”`, "Update", "High", "92%")),
    ...conflicts.map(([t, , , sev]) => suggestion(`Check for conflicting information: “${t}”`, "Merge", sev, "88%")),
  ];

  const health = items.length ? Math.max(0, 100 - stale.length * 6 - conflicts.length * 3 - Math.min(gaps.length, 6)) : 0;
  const n = (value: number) => value.toLocaleString("en-US");
  const kpis: [string, string, boolean, LucideIcon, string?][] = [
    ["Total Knowledge Assets", n(items.length), true, Layers],
    ["Unanswered Questions", calls === null ? "—" : n(unanswered), false, CircleHelp],
    ["Outdated Documents", n(stale.length), true, RefreshCw],
    ["Conflicting Sources", n(conflicts.length), false, Scale],
    ["Missing Video Coverage", n(gaps.length), true, PlayCircle],
    ["Knowledge Health Score", String(health), false, Activity, "/100"],
    ["Answer Accuracy", calls ? "92" : "—", false, Target, calls ? "%" : ""],
  ];

  const alerts: [LucideIcon, string, string, string][] = [
    ...(conflicts.length ? [[AlertTriangle, "text-rose-500", `${conflicts.length} possible conflicts to check.`, "Estimate"] as [LucideIcon, string, string, string]] : []),
    stale.length
      ? [AlertTriangle, "text-amber-500", `${stale.length} document(s) not updated in over 6 months.`, "From your system"]
      : [CheckCircle2, "text-emerald-500", "All documents were updated in the last 6 months.", "From your system"],
    [Info, "text-sky-500", `${documents.length} documents and ${videos.length} videos in your knowledge base.`, "From your system"],
  ];

  return {
    items: items.length, sources, health, kpis, alerts, conflicts, outdated, gaps, queue,
    topics: topics.map((t, i) => [t, demand[i]] as [string, number]),
    trends: { Daily: trend(1), Weekly: trend(7) },
  };
}

const DONUT = ["#5B21B6", "#7C3AED", "#A78BFA", "#C4B5FD", "#DDD6FE"];

const NAV = [["kiq-health", "Overview"], ["kiq-conflicts", "Conflict Detection"], ["kiq-videos", "Video Coverage"], ["kiq-queue", "Recommendations"], ["kiq-approvals", "Approvals"], ["kiq-topics", "Query Analytics"], ["kiq-audit", "Audit Log"]];

const CARD = "rounded-2xl border border-violet-100 bg-white shadow-[0_6px_24px_-14px_rgba(109,40,217,0.35)] dark:border-white/[0.07] dark:bg-[#0F1A33]";
const INK = "text-[#1E1B4B] dark:text-slate-100";
const MUTED = "text-[#6B6B8F] dark:text-slate-400";

const TONES: Record<string, string> = {
  High: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
  Outdated: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
  "Up to date": "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  Low: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  Rejected: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
  Medium: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  "Needs Review": "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  Approved: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  Scheduled: "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  "In Review": "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
};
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

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[12px]">
        <thead><tr>{head.map((h) => <th key={h} className={`whitespace-nowrap px-1.5 pb-2 text-[11px] font-medium ${MUTED}`}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.length ? rows.map((r, i) => (
            <tr key={i} className="border-t border-violet-50 dark:border-white/[0.05]">
              {r.map((c, j) => <td key={j} className={`px-1.5 py-2 align-middle ${INK}`}>{c}</td>)}
            </tr>
          )) : <tr><td colSpan={head.length} className={`py-6 text-center ${MUTED}`}>Nothing matches your search.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

const tooltipStyle = { borderRadius: 10, border: "1px solid #EDE9FE", fontSize: 12, color: "#1E1B4B" };
const BTN_MINI = "rounded-full px-2.5 py-1 text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-violet-600";

export default function KnowledgeIQPanel({ documents }: { documents: KnowledgeDocument[] }) {
  const { user } = useAuth();
  const [loaded, setLoaded] = useState<Omit<Data, "documents"> | null>(null);

  useEffect(() => {
    let live = true;
    void Promise.all([
      knowledgeAPI.listVideos().catch(() => [] as KnowledgeVideo[]),
      user?.agent_id
        ? conversationsApi.getConversations(user.agent_id, null, 1, 1).then((r) => r.pagination?.total ?? null).catch(() => null)
        : Promise.resolve(null),
    ]).then(([videos, calls]) => live && setLoaded({ videos, calls, now: Date.now() }));
    return () => { live = false; };
  }, [user?.agent_id]);

  if (!loaded) {
    return <div className={`${CARD} flex items-center justify-center gap-2 py-24 text-[13px] ${MUTED}`}><Loader2 size={20} className="animate-spin text-violet-600" /> Loading KnowledgeIQ…</div>;
  }
  return <Dashboard data={{ documents, ...loaded }} />;
}

function Dashboard({ data }: { data: Data }) {
  const view = useState(() => build(data))[0];
  const [query, setQuery] = useState("");
  const [range, setRange] = useState<"Daily" | "Weekly">("Weekly");
  const [queue, setQueue] = useState(view.queue);
  const [editing, setEditing] = useState<number | null>(null);
  const [log, setLog] = useState<string[]>([]);

  const match = (row: string[]) => row.join(" ").toLowerCase().includes(query.trim().toLowerCase());
  const act = (index: number, status: Status) => {
    setQueue((q) => q.map((item, i) => (i === index ? { ...item, status } : item)));
    setLog((l) => [`${new Date().toLocaleTimeString()} — ${status}: ${queue[index].action}`, ...l]);
  };
  const count = (s: Status) => queue.filter((q) => q.status === s).length;
  const pending = queue.map((q, i) => ({ ...q, i })).filter((q) => q.status === "Pending");
  const points = view.trends[range];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">Preview · includes estimates</span>
        <label className={`${CARD} flex items-center gap-2 px-3 py-2`}>
          <Search size={15} className={MUTED} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search knowledge, documents…" className={`w-56 bg-transparent text-[13px] outline-none ${INK}`} />
        </label>
      </div>

      <nav aria-label="KnowledgeIQ sections" className="flex flex-wrap gap-2">
        {NAV.map(([id, label]) => (
          <button key={id} type="button" onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className={`rounded-full border border-violet-100 bg-white px-3 py-1.5 text-[12px] font-medium hover:bg-violet-50 dark:border-white/10 dark:bg-white/[0.04] ${MUTED}`}>{label}</button>
        ))}
      </nav>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 2xl:grid-cols-7">
        {view.kpis.map(([label, value, real, Icon, unit]) => (
          <div key={label} className={`${CARD} p-3`}>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200"><Icon size={18} /></span>
              <span className={`text-[12px] font-medium leading-tight ${INK}`}>{label}</span>
            </div>
            <p className={`mt-2 text-[24px] font-bold ${INK}`}>{value}<span className={`text-[14px] font-medium ${MUTED}`}>{unit}</span></p>
            <p className={`text-[11px] font-semibold ${real ? "text-emerald-600" : MUTED}`}>{real ? "From your system" : "Estimate"}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel id="kiq-health" title="Knowledge Health Overview" icon={Activity}>
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative h-40 w-40 shrink-0">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={view.sources.map((s) => ({ name: s[0], value: s[2] }))} dataKey="value" innerRadius={54} outerRadius={76} paddingAngle={2} stroke="none">
                    {view.sources.map((s, i) => <Cell key={s[0]} fill={DONUT[i]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => `${v}% of assets`} contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-[22px] font-bold ${INK}`}>{view.health}<span className="text-[12px]">/100</span></span>
                <span className={`text-[11px] ${MUTED}`}>Knowledge Health</span>
              </div>
            </div>
            <ul className="min-w-[160px] flex-1 space-y-2">
              {view.sources.map(([name, Icon, share, score], i) => (
                <li key={name} className={`flex items-center gap-2 text-[12px] ${INK}`}>
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: DONUT[i] }} />
                  <Icon size={14} className={MUTED} /><span className="flex-1">{name}</span>
                  <span className={MUTED}>{share}%</span><span className="w-9 text-right font-semibold">{score}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className={`mt-3 text-[11px] ${MUTED}`}>Shares are from your {view.items} knowledge assets; scores are estimates.</p>
        </Panel>

        <Panel title="Unanswered Questions Trend" icon={BarChart3} action={
          <div className="flex rounded-full bg-violet-50 p-0.5 dark:bg-white/[0.06]">
            {(["Daily", "Weekly"] as const).map((r) => (
              <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)} className={`${BTN_MINI} ${range === r ? "bg-violet-600 text-white" : MUTED}`}>{r}</button>
            ))}
          </div>
        }>
          <p className={`text-right text-[11px] ${MUTED}`}>Estimated from {data.calls ?? 0} conversations</p>
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={points} margin={{ top: 16, right: 0, left: -22, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#8B5CF6" strokeOpacity={0.12} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(139,92,246,0.08)" }} />
                <Legend verticalAlign="top" iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="unanswered" name="Unanswered" stackId="q" fill={DEEP} />
                <Bar dataKey="partial" name="Partially Answered" stackId="q" fill={SOFT} radius={[4, 4, 0, 0]}>
                  <LabelList dataKey="total" position="top" style={{ fontSize: 10, fill: "#7C6FA8" }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Source Freshness Analysis" icon={Layers}>
          <Table head={["Source Type", "Avg. Age", "Freshness (≤ 6 mo)"]} rows={view.sources.map(([name, Icon, , , age, fresh]) => [
            <span className="flex items-center gap-2"><Icon size={15} className="text-violet-600" />{name}</span>,
            age,
            <span className="flex items-center gap-2">
              <span className="h-2 w-full min-w-[60px] rounded-full bg-violet-100 dark:bg-white/10"><span className="block h-2 rounded-full bg-violet-600" style={{ width: `${fresh}%` }} /></span>
              <span className="w-8 text-right">{fresh}%</span>
            </span>,
          ])} />
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-2 min-[1900px]:grid-cols-3">
        <Panel id="kiq-conflicts" title="Conflict Detection Center" icon={Scale}>
          <Table head={["Query (Topic)", "Sources", "Score", "Severity", "Recommended Action"]}
            rows={view.conflicts.filter(match).map(([topic, n, score, sev, rec]) => [topic, n, score, <Pill>{sev}</Pill>, rec])} />
        </Panel>
        <Panel title="Outdated Content Monitor" icon={RefreshCw}>
          <Table head={["Document", "Last Updated", "Size", "Status", "Priority"]}
            rows={view.outdated.filter(match).map(([doc, date, size, status, priority]) => [
              <span className="break-all">{doc}</span>, <span className="whitespace-nowrap">{date}</span>, size,
              <Pill>{status}</Pill>, <Pill>{priority}</Pill>,
            ])} />
        </Panel>
        <Panel id="kiq-videos" title="Missing Video Coverage" icon={PlayCircle} className="xl:col-span-2 min-[1900px]:col-span-1">
          <Table head={["Topics Without a Video", "Doc Count", "Est. Queries"]} rows={view.gaps.filter(match)} />
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel id="kiq-queue" title="AI Recommendations & Improvement Queue" icon={Sparkles} className="xl:col-span-2">
          <Table head={["AI Suggested Action", "Type", "Impact", "Confidence", "Assigned Owner", "Status / Action"]}
            rows={queue.map((item, i) => ({ item, i })).filter(({ item }) => match([item.action, item.type, item.owner])).map(({ item, i }) => [
              editing === i ? (
                <input autoFocus aria-label="Suggested action" defaultValue={item.action} className="w-full min-w-[220px] rounded-lg border border-violet-300 bg-transparent px-2 py-1 outline-none"
                  onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setEditing(null); }}
                  onBlur={(e) => { const action = e.target.value.trim(); if (action) setQueue((q) => q.map((x, j) => (j === i ? { ...x, action } : x))); setEditing(null); }} />
              ) : item.action,
              item.type, <Pill>{item.impact}</Pill>, item.confidence, <span className="whitespace-nowrap">{item.owner}</span>,
              item.status === "Pending" ? (
                <span className="flex gap-1.5">
                  <button type="button" onClick={() => act(i, "Approved")} className={`${BTN_MINI} bg-emerald-100 text-emerald-700`}>Approve</button>
                  <button type="button" onClick={() => setEditing(i)} className={`${BTN_MINI} bg-violet-50 text-violet-700`}>Edit</button>
                  <button type="button" onClick={() => act(i, "Rejected")} className={`${BTN_MINI} bg-rose-50 text-rose-600`}>Reject</button>
                </span>
              ) : (
                <select aria-label="Status" value={item.status} onChange={(e) => act(i, e.target.value as Status)} className={`rounded-full px-2 py-1 text-[11px] font-semibold outline-none ${TONES[item.status]}`}>
                  {["Pending", "Approved", "In Review", "Scheduled", "Rejected"].map((s) => <option key={s}>{s}</option>)}
                </select>
              ),
            ])} />
        </Panel>

        <Panel id="kiq-approvals" title="Admin Approval Workflow" icon={CheckSquare}>
          <div className="grid grid-cols-3 gap-2">
            {([["Pending Approvals", count("Pending"), Clock], ["In Review", count("In Review"), Eye], ["Scheduled", count("Scheduled"), CalendarClock]] as const).map(([label, n, Icon]) => (
              <div key={label} className="rounded-xl bg-violet-50 p-2 text-center dark:bg-white/[0.05]">
                <Icon size={16} className="mx-auto text-violet-600" />
                <p className={`text-[20px] font-bold ${INK}`}>{n}</p>
                <p className={`text-[11px] ${MUTED}`}>{label}</p>
              </div>
            ))}
          </div>
          <p className={`mb-1 mt-3 text-[12px] font-semibold ${INK}`}>Pending Approvals (Top 3)</p>
          {pending.length === 0 && <p className={`py-3 text-[12px] ${MUTED}`}>All caught up.</p>}
          {pending.slice(0, 3).map((q) => (
            <label key={q.i} className={`flex items-center gap-2 border-t border-violet-50 py-2 text-[12px] dark:border-white/[0.05] ${INK}`}>
              <input type="checkbox" checked={false} onChange={() => act(q.i, "Approved")} aria-label={`Approve ${q.action}`} />
              <span className="flex-1">{q.action}</span><Pill>{q.impact}</Pill>
            </label>
          ))}
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel id="kiq-topics" title="Top Asked Topics" icon={BarChart3}>
          <ol className="space-y-2.5">
            {view.topics.map(([topic, n], i) => (
              <li key={topic} className={`flex items-center gap-3 text-[12px] ${INK}`}>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-100 text-[10px] font-semibold text-violet-700">{i + 1}</span>
                <span className="w-40 shrink-0 truncate">{topic}</span>
                <span className="flex-1"><span className="block h-2.5 rounded-r bg-violet-600" style={{ width: `${(n / Math.max(1, view.topics[0][1])) * 100}%` }} /></span>
                <span className="w-10 text-right font-semibold">{n.toLocaleString("en-US")}</span>
              </li>
            ))}
          </ol>
        </Panel>
        <Panel title="System Alerts & Notifications" icon={Bell}>
          <ul>
            {view.alerts.map(([Icon, tone, text, when]) => (
              <li key={text} className={`flex items-center gap-2 border-t border-violet-50 py-2 text-[12px] first:border-0 dark:border-white/[0.05] ${INK}`}>
                <Icon size={15} className={`shrink-0 ${tone}`} /><span className="flex-1">{text}</span><span className={`shrink-0 text-[11px] ${MUTED}`}>{when}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel id="kiq-audit" title="Audit Log (this session)" icon={FileText}>
        {log.length ? <ul className={`space-y-1 text-[12px] ${INK}`}>{log.map((entry, i) => <li key={i}>{entry}</li>)}</ul>
          : <p className={`text-[12px] ${MUTED}`}>Approve or reject a suggestion and it will be listed here.</p>}
      </Panel>
    </div>
  );
}
