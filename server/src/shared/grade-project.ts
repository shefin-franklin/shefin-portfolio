import type { Entry } from './entries.ts';

export const gradeProject = {
  slug: 'gradescope',
  app: '/gradescope',
  demo: 'https://www.shefin.dev/gradescope',
  image: '/gradescope/opengraph-image',
  title: 'GradeScope',
  summary:
    'Calculate credit-weighted SGPA and CGPA for KTU B.Tech, then plan the grades you need to reach your target.'
};

export function isGradeProject(item: Pick<Entry, 'slug' | 'demo'>) {
  return item.slug === gradeProject.slug || item.demo?.replace(/\/$/, '') === gradeProject.demo;
}

export const gradeEntry: Entry = {
  slug: gradeProject.slug,
  title: gradeProject.title,
  summary: gradeProject.summary,
  published: true,
  cover: 'workspace',
  tags: 'Education, Next.js, TypeScript',
  demo: gradeProject.demo,
  url: 'https://github.com/shefin-franklin/shefin-portfolio/tree/main/client/src/features/gradescope',
  content: [
    'A four-credit course changes your average more than a one-credit lab. GradeScope uses course credits to estimate semester and cumulative grades across KTU B.Tech programmes.',
    'Start with your grade card. Enter courses individually or use the SGPA and credits from a completed semester. You can edit each subject and credit count to match your department, electives and scheme.',
    'Leave upcoming grades blank to see a possible combination for your goal. The planner also shows the highest average still within reach.',
    'Your entries stay in this browser, and you can clear them when you finish.'
  ].join('\n\n')
};
