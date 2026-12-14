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
      cover: 'code',
      tags: 'Next.js, TypeScript, MongoDB',
      summary:
        'A home for my projects and writing, with a custom publishing tool built using Next.js, TypeScript and MongoDB.',
      content:
        'I built this site with Next.js and TypeScript. It uses Express and MongoDB to store my projects and posts.\n\nTry the palette button to change the colours and type across the site.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio',
      published: true
    },
    {
      title: 'Application workspace',
      slug: 'application-workspace',
      cover: 'workspace',
      tags: 'Next.js, MongoDB',
      summary:
        'One dashboard for managing separate user directories, products and login accounts across apps.',
      content:
        'What happens when I switch applications while editing a user? The record belongs to the previous app, so carrying its link into the next one could open the wrong profile.\n\nThe switcher keeps list pages open and drops record IDs. On the server, every request checks that the signed-in administrator owns the selected app before loading its records.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/tree/main/src/app/admin',
      published: true
    },
    {
      title: 'Email verification flow',
      slug: 'email-verification',
      cover: 'mail',
      tags: 'Express, TypeScript',
      summary:
        'A six-digit sign-up flow with email delivery, resend timers and one-time password reset links.',
      content:
        'The sign-up form keeps the details in place while the user checks their inbox. It accepts a pasted six-digit code and shows when another email can be requested.\n\nThe API stores a signature of the code. A successful check removes the challenge, and an expired code cannot be reused.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/tree/main/server/src/services',
      published: true
    }
  ],
  blog: [
    {
      title: 'Keeping a colour palette across pages',
      slug: 'one-palette-across-pages',
      tags: 'Design, Next.js',
      summary:
        'How the portfolio remembers a colour choice when you open a post or refresh the page.',
      content:
        'Try choosing a palette on the home page, then open a project in a new tab. The first thing to look for is a flash of the default colours. That can happen if the browser has to wait for JavaScript to apply a saved preference.\n\nHere the palette lives in a cookie. Next.js reads it before returning the page and adds the theme to the root element. The header, form fields and cards all inherit the same colour variables.\n\nLight and dark mode are a separate choice. That lets me keep a favourite palette while following the appearance of my device.',
      url: '',
      published: true
    },
    {
      title: 'What makes a useful project URL?',
      slug: 'useful-project-urls',
      tags: 'Publishing, Next.js',
      summary:
        'A small publishing decision that lets me rewrite a project title without breaking a shared link.',
      content:
        'A project title often changes while I write about it. If the URL comes directly from the title every time I save, a small edit can break a link someone bookmarked.\n\nThe editor keeps a separate field for the slug. For example, the email verification project lives at /projects/email-verification. I can change its heading and leave that address alone.\n\nBefore publishing, the API checks for duplicate slugs within the section. A post and a project can share a slug because their paths start with different words.',
      url: '',
      published: true
    }
  ]
};
