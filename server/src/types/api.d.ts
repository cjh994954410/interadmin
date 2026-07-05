/**
 * Standard API response types.
 */

export interface ApiResponse<T = any> {
  message?: string;
  data?: T;
  token?: string;
  user?: any;
  results?: any[];
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
}

export interface PaginatedResponse<T = any> {
  data: T[];
  pagination: Pagination;
}

export interface StatsSummary {
  ops: {
    total: number;
    normal: number;
    warning: number;
    abnormal: number;
    active: number;
    onePlusOne: number;
    hasERP: number;
    paid: number;
    free: number;
  };
  deployments: {
    preparing: number;
    deploying: number;
    testing: number;
    blocked: number;
  };
  customers: {
    total: number;
    contact: number;
    negotiation: number;
    deployed: number;
    failed: number;
  };
  requirements: {
    total: number;
    draft: number;
    submitted: number;
    following: number;
    blocked: number;
  };
  newThisMonth: number;
}

export interface StatsMonthly {
  labels: string[];
  ops: number[];
  deployments: number[];
  customers: number[];
}

export interface SearchResult {
  module: string;
  label: string;
  icon: string;
  route: string;
  items: { _id: string; title: string; subtitle: string; route: string }[];
}

export interface BatchRequest {
  ids: string[];
  action: "delete" | "status" | "stage";
  value?: string;
}

export interface BatchResponse {
  message: string;
}
