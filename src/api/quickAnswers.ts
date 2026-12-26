import { apiClient } from "./apiClient";

/** Common questions and approved answers. The backend scopes them from the token. */
export interface QuickAnswer {
  id: string;
  category: string;
  question: string;
  answer: string;
  status: "pending" | "approved";
  source: "call" | "manual" | "import";
  times_asked: number;
  supported: boolean;
}

export type QuickAnswerDraft = Pick<QuickAnswer, "category" | "question" | "answer">;

const BASE = "/v3/knowledge/quick-answers";

export const quickAnswersAPI = {
  list: async (): Promise<QuickAnswer[]> => (await apiClient.get(BASE)).data?.items ?? [],
  add: async (draft: QuickAnswerDraft) => {
    await apiClient.post(BASE, draft);
  },
  update: async (id: string, patch: Partial<QuickAnswerDraft> & { status?: "approved" }) => {
    await apiClient.patch(`${BASE}/${id}`, patch);
  },
  remove: async (id: string) => {
    await apiClient.delete(`${BASE}/${id}`);
  },
  importExcel: async (file: File): Promise<{ imported: number; skipped: number }> => {
    const form = new FormData();
    form.append("file", file);
    return (await apiClient.post(`${BASE}/import`, form, { headers: { "Content-Type": "multipart/form-data" } })).data;
  },
};
