type Section = 'blog' | 'projects';

export type DashboardSummary = {
  maintenance: boolean;
  users: number;
  submissions: number;
  enquiries: number;
  content: { section: Section; published: number; scheduled: number; drafts: number }[];
  drafts: { section: Section; title: string; slug: string }[];
  upcoming: { title: string; at: string; kind: string }[];
  traffic: { day: string; views: number }[];
};
