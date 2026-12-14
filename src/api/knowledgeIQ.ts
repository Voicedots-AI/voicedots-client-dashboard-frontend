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
  run: { status: "running" | "done" | "failed"; finished_at: string | null; calls_failed: number; calls_remaining: number; error: string | null } | null;
  window_days: number;
  calls_analysed: number;
  questions: { answered: number; partial: number; unanswered: number };
  daily: { day: string; unanswered: number; partial: number }[];
  topics: { topic: string; asked: number; not_fully_answered: number }[];
  unanswered: { question: string; topic: string; called_at: string; checked: boolean }[];
  findings: Finding[];
  audit: { title: string; status: string; created_at: string }[];
}

const knowledgeIQ = {
  report: async (): Promise<KnowledgeReport> => (await apiClient.get("/v3/knowledge/iq/report")).data,
  analyze: async () => (await apiClient.post("/v3/knowledge/iq/analyze")).data,
  decide: async (id: string, status: FindingStatus) => (await apiClient.patch(`/v3/knowledge/iq/findings/${id}`, { status })).data,
};

export default knowledgeIQ;
