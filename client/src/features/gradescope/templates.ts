import { course } from './grades.ts';

export const departments = [
  'Computer Science & Engineering',
  'Information Technology',
  'Artificial Intelligence & Data Science',
  'Artificial Intelligence & Machine Learning',
  'Computer Science & Business Systems',
  'Cyber Security',
  'Electronics & Communication Engineering',
  'Electrical & Electronics Engineering',
  'Electronics & Instrumentation',
  'Applied Electronics & Instrumentation',
  'Civil Engineering',
  'Mechanical Engineering',
  'Chemical Engineering',
  'Agricultural Engineering',
  'Aeronautical Engineering',
  'Automobile Engineering',
  'Biomedical Engineering',
  'Biotechnology',
  'Food Technology',
  'Industrial Engineering',
  'Instrumentation & Control',
  'Marine Engineering',
  'Mechatronics',
  'Metallurgical & Materials Engineering',
  'Naval Architecture',
  'Polymer Engineering',
  'Production Engineering',
  'Robotics & Automation',
  'Safety & Fire Engineering'
];

type Slots = [string, number][];
// Editable starters only. College allocations, elective baskets and labs can vary.
const firstYear: Slots[] = [
  [
    ['Mathematics I', 3],
    ['Physics / Chemistry', 4],
    ['Engineering graphics & CAD', 3],
    ['Electrical & electronics engineering', 4],
    ['Algorithmic thinking with Python', 4],
    ['Electrical & electronics workshop', 1]
  ],
  [
    ['Mathematics II', 3],
    ['Chemistry / Physics', 4],
    ['Foundations of computing', 3],
    ['Programming in C', 4],
    ['Programme core I', 4],
    ['Entrepreneurship & IPR', 3],
    ['IT workshop', 1]
  ]
];
const physical: Slots[] = [
  [
    ['Mathematics I', 3],
    ['Physics / Chemistry', 4],
    ['Engineering mechanics', 3],
    ['Mechanical & civil engineering', 4],
    ['Algorithmic thinking with Python', 4],
    ['Engineering workshop', 1]
  ],
  [
    ['Mathematics II', 3],
    ['Chemistry / Physics', 4],
    ['Engineering graphics & CAD', 3],
    ['Electrical & electronics engineering', 4],
    ['Programme core I', 4],
    ['Entrepreneurship & IPR', 3],
    ['Electrical & electronics workshop', 1]
  ]
];
const common: Slots[] = [
  [
    ['Mathematics III', 3],
    ['Programme core II', 4],
    ['Programme core III', 4],
    ['Programme core IV', 4],
    ['Engineering science', 4],
    ['Humanities', 2],
    ['Lab I', 2],
    ['Lab II', 2]
  ],
  [
    ['Mathematics IV', 3],
    ['Programme core V', 4],
    ['Programme core VI', 4],
    ['Programme core VII', 4],
    ['Programme elective I', 3],
    ['Humanities', 2],
    ['Lab I', 2],
    ['Lab II', 2]
  ],
  [
    ['Core course', 4],
    ['Core course', 4],
    ['Core course', 3],
    ['Core course', 4],
    ['Programme elective II', 3],
    ['Lab I', 2],
    ['Lab II', 2]
  ],
  [
    ['Core course', 4],
    ['Core course', 3],
    ['Programme elective III', 3],
    ['Core course', 4],
    ['Open elective I', 3],
    ['Lab', 2],
    ['Mini project', 2]
  ],
  [
    ['Programme elective IV', 3],
    ['Programme elective V', 3],
    ['Open elective II', 3],
    ['Seminar', 2],
    ['Project phase I', 2]
  ],
  [
    ['Programme elective VI', 3],
    ['Open elective III', 3],
    ['Project phase II', 6]
  ]
];
const cs = [
  [
    'Mathematics III',
    'Theory of computation',
    'Data structures & algorithms',
    'Object oriented programming',
    'Digital electronics & logic design',
    'Economics for engineers',
    'Data structures lab',
    'Digital lab'
  ],
  [
    'Mathematics IV',
    'Database management systems',
    'Operating systems',
    'Computer organization & architecture',
    'Programme elective I',
    'Humanities',
    'Operating systems lab',
    'DBMS lab'
  ],
  [
    'Computer networks',
    'Design & analysis of algorithms',
    'Machine learning',
    'Microcontrollers',
    'Programme elective II',
    'Networks lab',
    'Machine learning lab'
  ],
  [
    'Compiler design',
    'Advanced computing systems',
    'Programme elective III',
    'Fundamentals of cyber security',
    'Open elective I',
    'Systems lab',
    'Mini project'
  ]
];
export const templates = [
  '2024 · Computing / electrical',
  '2024 · Physical sciences',
  '2019 · Common layout',
  'Custom'
];
export function starter(template: string, branch: string, sem: number) {
  if (template === templates[3]) return [course()];
  if (template === templates[2]) {
    const slots: Slots =
      sem < 2
        ? [
            ['Mathematics', 4],
            ['Physics / Chemistry', 4],
            ['Mechanics / Graphics', 3],
            ['Basic engineering', 4],
            ['Science lab', 1],
            ['Workshop', 1],
            ['Humanities', 1]
          ]
        : [
            ['Core I', 4],
            ['Core II', 4],
            ['Core III', 4],
            ['Core IV', 4],
            ['Elective', 3],
            ['Lab I', 2],
            ['Lab II', 2]
          ];
    if (sem === 1) slots.push(['Programming in C', 4]);
    return slots.map(([name, c]) => course(name, String(c)));
  }
  const slots = sem < 2 ? (template === templates[1] ? physical : firstYear)[sem] : common[sem - 2];
  const names = branch === departments[0] && template === templates[0] ? cs[sem - 2] : undefined;
  return slots.map(([name, c], i) => course(names?.[i] ?? name, String(c)));
}
