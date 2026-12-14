import { apiClient, API_BASE_URL } from "./apiClient";

/**
 * Knowledge base API.
 *
 * Documents are the files the assistant reads, stored and returned whole. The
 * backend resolves which knowledge base belongs to the caller from their token,
 * so nothing here identifies a client.
 */

export interface KnowledgeDocument {
  filename: string;
  characters: number;
  updated_at: string | null;
}

export interface KnowledgeDocumentContent extends KnowledgeDocument {
  content: string;
}

export interface DocumentVersion {
  id: string;
  saved_at: string;
  characters: number;
}

export type MediaKind = "video" | "image" | "pdf" | "sheet";

export interface KnowledgeVideo {
  kind?: MediaKind;
  id: string;
  title: string;
  keywords: string;
  size_bytes: number;
  mime_type: string;
  active: boolean;
  created_at: string | null;
  url: string;
}

export const videoSrc = (v: KnowledgeVideo) => `${API_BASE_URL}${v.url}`;

export const knowledgeAPI = {
  listVideos: async (): Promise<KnowledgeVideo[]> => {
    const res = await apiClient.get("/v3/knowledge/videos");
    return res.data?.videos ?? [];
  },

  uploadVideo: async (file: File, title: string, keywords: string, onProgress?: (pct: number) => void) => {
    const form = new FormData();
    form.append("title", title);
    form.append("keywords", keywords);
    form.append("file", file);
    const res = await apiClient.post("/v3/knowledge/videos", form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 0,
      onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
    });
    return res.data as { status: string; id: string };
  },

  updateVideo: async (id: string, patch: Partial<Pick<KnowledgeVideo, "title" | "keywords" | "active">>) => {
    const res = await apiClient.patch(`/v3/knowledge/videos/${id}`, patch);
    return res.data;
  },

  replaceVideoFile: async (id: string, file: File, onProgress?: (pct: number) => void) => {
    const form = new FormData();
    form.append("file", file);
    const res = await apiClient.put(`/v3/knowledge/videos/${id}/file`, form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 0,
      onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
    });
    return res.data;
  },

  deleteVideo: async (id: string) => {
    const res = await apiClient.delete(`/v3/knowledge/videos/${id}`);
    return res.data;
  },

  listDocuments: async (): Promise<{
    domain: string;
    documents: KnowledgeDocument[];
    total_characters: number;
  }> => {
    const res = await apiClient.get("/v3/knowledge/documents");
    return res.data;
  },

  getDocument: async (filename: string): Promise<KnowledgeDocumentContent> => {
    const res = await apiClient.get(
      `/v3/knowledge/documents/${encodeURIComponent(filename)}`
    );
    return res.data;
  },

  saveDocument: async (filename: string, content: string) => {
    const res = await apiClient.post(
      `/v3/knowledge/documents/${encodeURIComponent(filename)}`,
      { content }
    );
    return res.data as { status: string; characters: number; note?: string };
  },

  listVersions: async (filename: string): Promise<DocumentVersion[]> => {
    const res = await apiClient.get(
      `/v3/knowledge/documents/${encodeURIComponent(filename)}/versions`
    );
    return res.data?.versions ?? [];
  },

  restoreVersion: async (filename: string, versionId: string) => {
    const res = await apiClient.post(
      `/v3/knowledge/documents/${encodeURIComponent(filename)}/restore/${versionId}`
    );
    return res.data;
  },
};

export default knowledgeAPI;
