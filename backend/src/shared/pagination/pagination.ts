export type PaginationInput = {
  page?: number;
  limit?: number;
};

export function normalizePagination(input: PaginationInput) {
  const page = Math.max(1, Number(input.page || 1));
  const limit = Math.min(100, Math.max(1, Number(input.limit || 20)));

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
}
