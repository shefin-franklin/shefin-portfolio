import { hasContent, resumeSchema, type Resume, type Entry, type Section } from '#shared/resume';

export const blankEntry: Entry = {
  title: '',
  organization: '',
  dates: '',
  description: '',
  link: ''
};
export function section(heading: string): Section {
  return { heading, text: '', entries: [] };
}
export const empty: Resume = {
  version: 1,
  template: 'Modern',
  accent: 'Pine',
  name: '',
  role: '',
  email: '',
  phone: '',
  location: '',
  website: '',
  linkedin: '',
  github: '',
  photo: '',
  summary: '',
  sections: ['Experience', 'Education', 'Skills', 'Projects', 'Certifications', 'Languages'].map(
    section
  )
};
export const sample: Resume = {
  ...empty,
  name: 'Maya Joseph',
  role: 'Product Designer',
  location: 'Kochi, India',
  email: 'maya@example.com',
  phone: '+91 90000 00000',
  website: 'maya.example.com',
  summary:
    'Product designer with five years of experience building accessible web and mobile experiences. I turn research into practical design systems for growing teams.',
  sections: [
    {
      heading: 'Experience',
      text: '',
      entries: [
        {
          ...blankEntry,
          title: 'Product Designer',
          organization: 'Harbour Studio',
          dates: '2023 – Present',
          description:
            'Redesigned merchant onboarding with engineering and support, reducing setup time by 35%.\nBuilt a library of 60 accessible components used by four product teams.\nRan monthly usability sessions with small business owners.'
        },
        {
          ...blankEntry,
          title: 'UX Designer',
          organization: 'Fieldwork Labs',
          dates: '2021 – 2023',
          description:
            'Prototyped a multilingual booking flow that increased completed reservations by 18%.\nMapped customer journeys with a team of five researchers and engineers.'
        }
      ]
    },
    {
      heading: 'Education',
      text: '',
      entries: [
        {
          ...blankEntry,
          title: 'Bachelor of Design',
          organization: 'Coastal Institute of Design',
          dates: '2017 – 2021'
        }
      ]
    },
    {
      heading: 'Skills',
      text: 'User research, prototyping, design systems, interaction design, accessibility, Figma, HTML, CSS',
      entries: []
    },
    {
      heading: 'Projects',
      text: '',
      entries: [
        {
          ...blankEntry,
          title: 'Wayfinder',
          organization: 'Independent project',
          dates: '2024',
          description: 'Designed a transit guide with offline routes for 12 neighbourhoods.'
        }
      ]
    },
    { heading: 'Languages', text: 'English, Malayalam', entries: [] }
  ]
};

// Keep text pasted from formatted documents compatible with the backup schema.
export function cleanInput(value: string) {
  return value.replace(/[\p{Cc}\p{Bidi_Control}]/gu, (c) =>
    c === '\n' ? c : c === '\t' ? ' ' : ''
  );
}
export function restore(raw: string) {
  if (raw.length > 600000) throw Error('Backup too large.');
  const result = resumeSchema.safeParse(JSON.parse(raw));
  if (!result.success) throw Error('Invalid ResumeForge backup.');
  return result.data;
}
export function move<T>(items: T[], index: number, by: number) {
  const copy = items.slice();
  if (index >= 0 && index < copy.length && index + by >= 0 && index + by < copy.length)
    copy.splice(index + by, 0, ...copy.splice(index, 1));
  return copy;
}
export function resumeText(doc: Resume) {
  return [
    doc.name,
    doc.role,
    [doc.email, doc.phone, doc.location].filter(Boolean).join(' | '),
    doc.website,
    doc.linkedin,
    doc.github,
    doc.summary && 'Summary\n' + doc.summary,
    ...doc.sections
      .filter(hasContent)
      .map((s) =>
        [
          s.heading,
          s.text,
          ...s.entries.map((e) =>
            [e.title, e.organization, e.dates, e.link, e.description].filter(Boolean).join('\n')
          )
        ]
          .filter(Boolean)
          .join('\n')
      )
  ]
    .filter(Boolean)
    .join('\n\n');
}
export function review(doc: Resume) {
  const entries = doc.sections.flatMap((s) => s.entries);
  return [
    [!!doc.name.trim() && !!doc.role.trim(), 'Include your name and target role.'],
    [!!doc.email.trim() && !!doc.phone.trim(), 'Include both email and phone.'],
    [
      doc.summary.trim().length >= 50 && doc.summary.trim().length <= 500,
      'Write a focused summary of 50–500 characters.'
    ],
    [
      doc.sections.some((s) => /skills/i.test(s.heading) && hasContent(s)),
      'List relevant skills under a clear Skills heading.'
    ],
    [
      entries.some((e) => e.dates.trim() && e.title.trim()),
      'Add dated work, education or project entries.'
    ],
    [
      entries.some((e) => /\d/.test(e.description)),
      'Quantify an achievement where you can substantiate it.'
    ],
    [!doc.photo, 'Omit the photo for text-first applications.']
  ] as const;
}
const ignore = new Set(
  'the and with from who will you your are can this that for our have has into their about years work team role should ability working experience skills required looking including using strong knowledge candidate must responsibilities'.split(
    ' '
  )
);
const shortSkills = new Set([
  'ai',
  'ml',
  'ui',
  'ux',
  'go',
  'c#',
  'c',
  'r',
  'qa',
  'bi',
  'js',
  'ts',
  'hr',
  'ar',
  'vr'
]);
const words = (value: string) =>
  value
    .toLowerCase()
    .match(/[\p{L}\p{N}][\p{L}\p{N}+#.-]*/gu)
    ?.map((w) => w.replace(/[.-]+$/, '')) ?? [];
export function keywords(doc: Resume, job: string) {
  const present = new Set(words(resumeText(doc)));
  const terms = Array.from(
    new Set(
      words(job).filter(
        (w) => (w.length > 2 || shortSkills.has(w)) && !ignore.has(w) && /\p{L}/u.test(w)
      )
    )
  ).slice(0, 40);
  return {
    found: terms.filter((w) => present.has(w)),
    missing: terms.filter((w) => !present.has(w))
  };
}
