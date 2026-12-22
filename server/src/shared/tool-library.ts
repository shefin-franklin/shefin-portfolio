// The list API accepts these fixed identifiers, never arbitrary database fields.
export const libraryOrders = ['newest', 'oldest', 'popular'] as const;
export const commonFilters = ['all', 'active', 'paused', 'expiring'] as const;
export const linkFilters = [...commonFilters, 'expired', 'exhausted'] as const;
export const codeFilters = [...commonFilters, 'locked'] as const;
export type LibraryOptions = {
  search: string;
  filter: (typeof linkFilters)[number] | (typeof codeFilters)[number];
  order: (typeof libraryOrders)[number];
};
export const defaultOptions: LibraryOptions = { search: '', filter: 'all', order: 'newest' };
export const labelLimit = 60;
export const searchLimit = 120;
