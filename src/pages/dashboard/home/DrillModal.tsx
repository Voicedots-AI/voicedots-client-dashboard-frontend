import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { Globe2, Phone, X } from "lucide-react";
import { format } from "date-fns";
import conversationsApi from "@/api/conversations";
import { useAuth } from "@/context/AuthContext";
import { drilldownChips, drilldownOf, readConversationQuery } from "@/lib/conversationFilters";
import type { ConversationsListSummary } from "@/types/conversation.types";

const PAGE_SIZE = 20;

const SENTIMENT_TONE: Record<string, string> = {
  positive: "bg-[#DDF7E8] text-[#118A4B] dark:bg-emerald-950/50 dark:text-emerald-300",
  neutral: "bg-[#FFF1D6] text-[#A86A00] dark:bg-amber-950/50 dark:text-amber-300",
  negative: "bg-[#FDE4EA] text-[#C42D52] dark:bg-rose-950/50 dark:text-rose-300",
};

const duration = (s = 0) => (!s ? "—" : s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);

/**
 * Popup list of the conversations a Home figure counted. `href` is the same
 * Conversations link the figure used to navigate to; its query is the filter.
 */
export function DrillModal({ href, onClose }: { href: string; onClose: () => void }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [rows, setRows] = useState<ConversationsListSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const query = readConversationQuery(new URL(href, window.location.origin).searchParams);
  const chips = drilldownChips(query);

  useEffect(() => setPage(1), [href]);

  useEffect(() => {
    if (!user?.agent_id) return;
    let stale = false;
    setLoading(true);
    setError("");
    conversationsApi
      .getConversations(
        user.agent_id, null, page, PAGE_SIZE,
        query.start_date, query.end_date, query.source, query.search, query.category,
        true, undefined, drilldownOf(query)
      )
      .then((res) => {
        if (stale) return;
        setRows(res.conversations);
        setTotal(res.pagination?.total ?? res.conversations.length);
        setPages(res.pagination?.pages ?? 1);
      })
      .catch(() => !stale && setError("Conversations could not be loaded. Please try again."))
      .finally(() => !stale && setLoading(false));
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [href, page, user?.agent_id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const open = (c: ConversationsListSummary) => {
    onClose();
    navigate(`/dashboard/conversations/${c.conversation_id}`, { state: { source: c.source } });
  };

  const th = "px-4 py-3 text-left text-[12px] font-semibold text-[#0B1B3F] dark:text-slate-100 whitespace-nowrap";
  const td = "px-4 py-3 text-[13px] text-[#0B1B3F] dark:text-slate-200";

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0B1B3F]/50 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Conversations"
        className="flex max-h-[88vh] w-full max-w-6xl flex-col rounded-2xl bg-white shadow-2xl ring-1 ring-sky-100 dark:bg-slate-900 dark:ring-slate-800"
      >
        <div className="flex items-center justify-between gap-3 border-b border-sky-100 px-6 py-4 dark:border-slate-800">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-[#0B1B3F] dark:text-slate-100">Conversations</h2>
            <span className="rounded-full bg-[#E3EEFF] px-2.5 py-0.5 text-[12px] font-semibold text-[#0F5FC4] dark:bg-blue-950/50 dark:text-blue-300">
              {loading && !rows.length ? "…" : `${total.toLocaleString()} conversations`}
            </span>
            {chips.map((c) => (
              <span key={c.key} className="rounded-full bg-[#EEF3FB] px-2.5 py-0.5 text-[11px] font-medium text-[#55648A] dark:bg-slate-800 dark:text-slate-300">
                {c.label}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-[#6B7A99] transition hover:bg-slate-100 hover:text-[#0B1B3F] dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto px-6 py-4">
          {error ? (
            <p className="py-12 text-center text-sm text-[#C42D52]">{error}</p>
          ) : loading && !rows.length ? (
            <p className="py-12 text-center text-sm text-[#6B7A99]">Loading…</p>
          ) : rows.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#6B7A99]">No conversations found.</p>
          ) : (
            <div className={`overflow-x-auto rounded-xl ring-1 ring-sky-100 dark:ring-slate-800 ${loading ? "opacity-60" : ""}`}>
              <table className="w-full min-w-[820px] border-collapse">
                <thead className="bg-[#F3F7FD] dark:bg-slate-800/60">
                  <tr>
                    <th className={th}>S.No.</th>
                    <th className={th}>Conversation</th>
                    <th className={th}>Contact</th>
                    <th className={th}>Channel</th>
                    <th className={th}>Date</th>
                    <th className={th}>Duration</th>
                    <th className={th}>Sentiment</th>
                    <th className={th}>Category</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c, i) => {
                    const isPhone = c.source === "phone_call" || c.source === "phone";
                    return (
                      <tr key={c.conversation_id} className="border-t border-sky-100 dark:border-slate-800">
                        <td className={`${td} tabular-nums`}>{(page - 1) * PAGE_SIZE + i + 1}</td>
                        <td className={`${td} max-w-[260px]`}>
                          <button
                            type="button"
                            onClick={() => open(c)}
                            className="block max-w-full truncate text-left font-semibold text-[#137EFD] hover:underline"
                          >
                            {c.title || "Untitled conversation"}
                          </button>
                        </td>
                        <td className={`${td} max-w-[160px] truncate`}>{c.contact_name || (isPhone ? "Caller" : "Visitor")}</td>
                        <td className={`${td} whitespace-nowrap`}>
                          <span className="inline-flex items-center gap-1.5">
                            {isPhone ? <Phone className="h-3.5 w-3.5" /> : <Globe2 className="h-3.5 w-3.5" />}
                            {isPhone ? "Phone" : "Website"}
                          </span>
                        </td>
                        <td className={`${td} whitespace-nowrap`}>
                          {c.start_time ? format(new Date(c.start_time * 1000), "dd MMM yyyy, h:mm a") : "—"}
                        </td>
                        <td className={`${td} whitespace-nowrap tabular-nums`}>{duration(c.duration)}</td>
                        <td className={td}>
                          {c.sentiment ? (
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${SENTIMENT_TONE[c.sentiment]}`}>
                              {c.sentiment}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className={`${td} whitespace-nowrap`}>{c.category || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-sky-100 px-6 py-3 text-[12px] text-[#6B7A99] dark:border-slate-800">
            <span>
              Page {page} of {pages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg px-3 py-1.5 font-semibold text-[#137EFD] ring-1 ring-sky-100 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pages || loading}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg px-3 py-1.5 font-semibold text-[#137EFD] ring-1 ring-sky-100 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
