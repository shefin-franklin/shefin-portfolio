import type { Portfolio } from './portfolio-schema.js';

// Public content only. Used before the first save and when the API is offline.
export const initial: Portfolio = {
  revision: 0,
  name: 'Shefin Franklin',
  bio: 'I’m a first-year B.Tech student at the College of Engineering Trivandrum. I build web apps and write about what I learn along the way.',
  github: 'https://github.com/shefin-franklin',
  college: 'College of Engineering Trivandrum',
  degree: 'B.Tech · First year',
  contact: 'Find me on GitHub',
  contactUrl: 'https://github.com/shefin-franklin',
  projects: [
    {
      title: 'Personal portfolio',
      slug: 'personal-portfolio',
      summary:
        'A home for my projects and writing, with a custom publishing tool built using Next.js, TypeScript and MongoDB.',
      content:
        'I built this site with Next.js and TypeScript. It uses Express and MongoDB to store my projects and posts.\n\nTry the palette button to change the colours and type across the site.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio',
      published: true
    }
  ],
  blog: []
};
