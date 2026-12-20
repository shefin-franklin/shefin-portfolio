// Shared JSON response for GET /api/admin/tools/dashboard. Keep this module
// independent of the API runtime so the frontend can build on its own.
type PublicationCounts = {
  published: number;
  drafts: number;
  scheduled: number;
};

export type DashboardReport = {
  maintenance: boolean;
  reviews: number;
  blog: PublicationCounts;
  projects: PublicationCounts;
  accounts: number;
  inviteOnly: boolean;
  unread: number;
  recent: { id: string; at: string; name: string; status: 'New' | 'Read' }[];
  daily: { day: string; views: number }[];
  top: { path: string; views: number }[];
};
