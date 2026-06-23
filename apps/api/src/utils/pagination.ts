export interface PaginationParams {
  page?: number   // 1-based, default 1
  limit?: number  // default 20, max 100
}

export interface PaginatedResult<T> {
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export function parsePagination(query: Record<string, string | undefined>): Required<PaginationParams> {
  return {
    page: Math.max(1, parseInt(query.page || '1', 10) || 1),
    limit: Math.min(100, Math.max(1, parseInt(query.limit || '20', 10) || 20)),
  }
}
