import { apiClient } from "./apiClient";

export type FindingStatus = "Pending" | "Approved" | "In Review" | "Scheduled" | "Rejected";

export interface Finding {
  id: string;
  type: "conflict" | "outdated" | "gap";
  title: string;
  detail: string;
  severity: "High" | "Medium" | "Low";
  evidence: { document: string; quote: string }[];
  status: FindingStatus;
}

export interface KnowledgeReport {
  documents_checked: boolean;
  enabled: boolean;
  latest_report: string | null;
  queue: { pending: number; failed: number };
  tokens: { input: number; output: number };
  run: { status: "running" | "done" | "failed"; finished_at: string | null; error: string | null } | null;
  window_days: number;
  calls_analysed: number;
  questions: { answered: number; partial: number; unanswered: number };
  daily: { day: string; unanswered: number; partial: number }[];
  topics: { topic: string; asked: number; not_fully_answered: number }[];
  unanswered: { question: string; topic: string; called_at: string }[];
  findings: Finding[];
  audit: { title: string; status: string; created_at: string }[];
}

const knowledgeIQ = {
  report: async (days: 7 | 30): Promise<KnowledgeReport> => (await apiClient.get("/v3/knowledge/iq/report", { params: { days } })).data,
  analyze: async () => (await apiClient.post("/v3/knowledge/iq/analyze")).data,
  decide: async (id: string, status: FindingStatus) => (await apiClient.patch(`/v3/knowledge/iq/findings/${id}`, { status })).data,
};

export default knowledgeIQ;
