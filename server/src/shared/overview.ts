export type PublicationCounts = { live: number; drafts: number; scheduled: number };

export type WorkspaceOverview = {
  products: number;
  users: number;
  openTasks: number;
  completedTasks: number;
  portfolio?: {
    blog: PublicationCounts;
    projects: PublicationCounts;
    unread: number;
    maintenance: boolean;
  };
};
