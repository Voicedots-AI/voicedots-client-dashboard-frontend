import { apiClient } from "@/api/apiClient";

/* ================= TYPES ================= */

export type LeadStatus = "Qualified" | "Unqualified" | "Follow Up";
import type { Lead } from "@/types/lead.types";

interface GetLeadsResponse {
  status: string;
  data: Lead[];
  pagination: {
    total?: number;
    qualified?: number;
    page?: number;
    total_count?: number;
    qualified_count?: number;
    all_count?: number;
    follow_up_count?: number;
    current_page?: number;
    limit: number;
    pages?: number;
    total_pages?: number;
  };
}

interface GetLeadDetailsResponse {
  status: string;
  data: Lead;
}

interface LeadsPagination {
  total: number;
  qualified: number;
  all: number;
  followUp: number;
  page: number;
  limit: number;
  pages: number;
}

interface UpdateLeadStatusResponse {
  status: string;
  message: string;
  data: {
    conversation_id: string;
    status: string;
  };
}

/* ================= API ================= */

const getApiVersion = (agentId?: string | null): string => {
  if (agentId && agentId.startsWith("voicedots_agent_")) {
    return "v3";
  }
  if (agentId && (agentId.startsWith("agent_") || agentId.startsWith("agenet_"))) {
    return "v1";
  }
  return "v1"; // Default to v1
};

const leadsApi = {
  getLeads: async (options?: {
    agentId?: string | null;
    startDate?: string;
    endDate?: string;
    status?: string | null;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: Lead[]; pagination: LeadsPagination }> => {
    try {
      const version = getApiVersion(options?.agentId);
      const response = await apiClient.get<GetLeadsResponse>(
        `/${version}/leads/`,
        {
          params: {
            start_date: options?.startDate || undefined,
            end_date: options?.endDate || undefined,
            status: options?.status || undefined,
            search: options?.search || undefined,
            page: options?.page || 1,
            limit: options?.limit || 50,
          },
        }
      );
      const pag = response.data.pagination;
      const sanitizeStr = (s: unknown): string | undefined => {
        if (typeof s === "string") {
          const l = s.trim().toLowerCase();
          if (l === "null" || l === "none" || l === "") return undefined;
          return s;
        }
        return undefined;
      };
      
      return {
        data: response.data.data.map((lead) => ({
           ...lead,
           name: sanitizeStr(lead.name),
           email: sanitizeStr(lead.email),
           phone: sanitizeStr(lead.phone),
           mobile: sanitizeStr(lead.mobile),
           summary: sanitizeStr(lead.summary),
           business_description: sanitizeStr(lead.business_description),
        })),
        pagination: {
          total: pag.total_count ?? pag.total ?? 0,
          qualified: pag.qualified_count ?? pag.qualified ?? 0,
          all: pag.all_count ?? pag.total_count ?? pag.total ?? 0,
          followUp: pag.follow_up_count ?? 0,
          page: pag.current_page ?? pag.page ?? 1,
          limit: pag.limit ?? 50,
          pages: pag.total_pages ?? pag.pages ?? 0,
        },
      };
    } catch (error) {
      console.error("Error fetching leads:", error);
      throw error;
    }
  },

  getLeadDetails: async (
    conversationId: string,
    agentId?: string | null
  ): Promise<Lead> => {
    try {
      const version = getApiVersion(agentId);
      const response =
        await apiClient.get<GetLeadDetailsResponse>(
          `/${version}/leads/${conversationId}`
        );
      const lead = response.data.data;
      const sanitizeStr = (s: unknown): string | undefined => {
        if (typeof s === "string") {
          const l = s.trim().toLowerCase();
          if (l === "null" || l === "none" || l === "") return undefined;
          return s;
        }
        return undefined;
      };

      return {
         ...lead,
         name: sanitizeStr(lead.name),
         email: sanitizeStr(lead.email),
         phone: sanitizeStr(lead.phone),
         mobile: sanitizeStr(lead.mobile),
         summary: sanitizeStr(lead.summary),
         business_description: sanitizeStr(lead.business_description),
      };
    } catch (error) {
      console.error(
        `Error fetching lead ${conversationId}:`,
        error
      );
      throw error;
    }
  },

  updateLeadStatus: async (
    conversationId: string,
    status: LeadStatus,
    agentId?: string | null
  ): Promise<void> => {
    try {
      const version = getApiVersion(agentId);
      await apiClient.patch<UpdateLeadStatusResponse>(
        `/${version}/leads/${conversationId}/status`,
        { status }
      );
    } catch (error) {
      console.error(
        `Error updating status for lead ${conversationId}:`,
        error
      );
      throw error;
    }
  },

  deleteLead: async (
    conversationId: string,
    agentId?: string | null
  ): Promise<void> => {
    try {
      const version = getApiVersion(agentId);
      await apiClient.delete(`/${version}/leads/${conversationId}`);
    } catch (error) {
      console.error(
        `Error deleting lead ${conversationId}:`,
        error
      );
      throw error;
    }
  },
};

export default leadsApi;
