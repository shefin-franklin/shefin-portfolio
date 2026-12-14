import type { Portfolio } from './portfolio-schema.js';

// Public content only. Used before the first save and when the API is offline.
export const initial: Portfolio = {
  revision: 0,
  name: 'Shefin Franklin',
  bio: 'I’m a first-year B.Tech student at the College of Engineering Trivandrum. I build web apps with TypeScript and write about the small decisions behind them, from a sign-in form to a publishing workflow.',
  github: 'https://github.com/shefin-franklin',
  college: 'College of Engineering Trivandrum',
  degree: 'B.Tech · First year',
  contact: 'Visit my GitHub profile',
  contactUrl: 'https://github.com/shefin-franklin',
  projects: [
    {
      title: 'Personal portfolio',
      slug: 'personal-portfolio',
      cover: 'print-studio',
      tags: 'Next.js, TypeScript, MongoDB',
      summary:
        'A home for my projects and writing, with a custom publishing tool built using Next.js, TypeScript and MongoDB.',
      content:
        'This site has two audiences. Readers can browse short project notes and articles without an account. Editors have a private workspace for preparing drafts, choosing illustrations and reviewing changes.\n\nNext.js renders each public page from a published version stored through Express and MongoDB. A separate summary keeps long articles out of the search results until you open one.\n\nTry changing the palette, opening a project and following a topic back to the archive. The colour choice travels with you.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio',
      published: true
    },
    {
      title: 'Application workspace',
      slug: 'application-workspace',
      cover: 'print-switcher',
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
      cover: 'print-verification',
      tags: 'Express, TypeScript',
      summary:
        'A six-digit sign-up flow with email delivery, resend timers and one-time password reset links.',
      content:
        'The sign-up form keeps the details in place while the user checks their inbox. It accepts a pasted six-digit code and shows when another email can be requested.\n\nThe API stores a signature of the code. A successful check removes the challenge, and an expired code cannot be reused.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/tree/main/server/src/services',
      published: true
    },
    {
      title: 'Editorial review queue',
      slug: 'editorial-review',
      cover: 'print-approval',
      tags: 'Publishing, TypeScript, React',
      summary: 'A review screen that separates proposed edits from the version visitors can read.',
      content:
        'A typo fix and a complete rewrite both start with the same button. The person reviewing the change needs to know which one they’re looking at before it goes live.\n\nThe review queue gives proposed content its own place in the dashboard. An editor can submit a change while readers continue to see the published version. A reviewer can inspect the proposal and decide whether it’s ready.\n\nThe interesting case is a second edit to the same piece. Keeping the submission separate makes it possible to check what has changed since the proposal was written.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/src/app/admin/reviews/queue.tsx',
      published: true
    },
    {
      title: 'Live portfolio updates',
      slug: 'live-portfolio',
      cover: 'print-sync',
      tags: 'Next.js, Express, MongoDB',
      summary: 'A small revision number keeps open pages in sync with the publishing dashboard.',
      content:
        'Imagine fixing a project summary while the home page is open on another screen. The page already has almost all the data it needs. It only needs to know when the published version changes.\n\nThe client sends the revision it last saw. The server can wait for a change before replying. When a newer version appears, the page asks Next.js for fresh content.\n\nA useful test is to keep a list and an article open together. After an edit, check both the short description in the list and the full article.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/src/features/portfolio/live-portfolio.tsx',
      published: true
    },
    {
      title: 'Illustration generator',
      slug: 'illustration-generator',
      cover: 'print-shapes',
      tags: 'SVG, Design, TypeScript',
      summary: 'Repeatable SVG compositions for posts and projects that have no screenshot.',
      content:
        'An email flow is hard to capture in one screenshot. A simple illustration can suggest the subject without exposing a real inbox.\n\nThe cover system turns the writing into a numeric seed. Drawing functions use that value to vary the composition. A card and its detail page can reproduce the same artwork even when the card only has a summary.\n\nThe editor also offers a variation control. It lets an author try a different arrangement while keeping the title and article untouched.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/src/features/portfolio/generated-cover.tsx',
      published: true
    },
    {
      title: 'Searchable reading archive',
      slug: 'reading-archive',
      cover: 'print-archive',
      tags: 'React, Next.js, Search',
      summary: 'Topic filters and a search field that turn a reading list into a shareable link.',
      content:
        'I wanted to send someone a short list of related articles without copying every address. The archive stores the search and selected topic in the URL.\n\nThe browser filters summaries by title, topic and description. Each search word must match, so adding another word narrows the list.\n\nTry searching for “web” and then choosing a topic. Copy the address into a fresh tab and compare the results.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/src/features/portfolio/browser.tsx',
      published: true
    },
    {
      title: 'Publishing sitemap',
      slug: 'publishing-sitemap',
      cover: 'print-sitemap',
      tags: 'SEO, Next.js, Publishing',
      summary: 'A sitemap built from the same published records readers see in the archives.',
      content:
        'A new article should have an address that search engines can discover as soon as an editor publishes it. A hand-maintained list would add another step to every release.\n\nThe sitemap route reads published projects and articles, then combines their slugs with the site origin. Drafts stay out of that list.\n\nThe failure case matters here. When the publishing API is unavailable, the route can signal a temporary problem instead of presenting a successful but empty archive.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/src/app/sitemap.xml/route.ts',
      published: true
    },
    {
      title: 'Account directory',
      slug: 'account-directory',
      cover: 'print-accounts',
      tags: 'React, Authentication, TypeScript',
      summary:
        'An application-specific account table with invitation, editing and access controls.',
      content:
        'When someone needs help signing in, the first question is which application their account belongs to. The directory keeps account actions inside the selected workspace.\n\nThe table provides a starting point for opening an individual record, checking its status and updating details. An invitation sends the new user a link to set their own password.\n\nA useful design constraint is that the operator should be able to complete the entire invitation without ever knowing the user’s password.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/src/app/admin/authentication/manager.tsx',
      published: true
    },
    {
      title: 'Social preview cards',
      slug: 'social-preview-cards',
      cover: 'print-previews',
      tags: 'SEO, Design, Next.js',
      summary: 'Page-specific previews for links shared outside the portfolio.',
      content:
        'A link to an article should tell the recipient more than the name of the site. Each page builds a title, a short description and an image from its own entry.\n\nThe metadata follows the public URL. A selected cover can travel with the article, while entries without a custom image use a generated preview. The illustrated studio scene introduces the home page.\n\nTo check the result, compare the image and description in the page source for two different articles. That also helps separate a metadata mistake from an old preview cached by a messaging app.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/src/app/portfolio.tsx',
      published: true
    }
  ],
  blog: [
    {
      title: 'Keeping a colour palette across pages',
      slug: 'one-palette-across-pages',
      cover: 'print-swatches',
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
      cover: 'print-addresses',
      tags: 'Publishing, Next.js',
      summary:
        'A small publishing decision that lets me rewrite a project title without breaking a shared link.',
      content:
        'A project title often changes while I write about it. If the URL comes directly from the title every time I save, a small edit can break a link someone bookmarked.\n\nThe editor keeps a separate field for the slug. For example, the email verification project lives at /projects/email-verification. I can change its heading and leave that address alone.\n\nBefore publishing, the API checks for duplicate slugs within the section. A post and a project can share a slug because their paths start with different words.',
      url: '',
      published: true
    },
    {
      title: 'When two editors open the same draft',
      slug: 'two-editors-one-draft',
      cover: 'print-collaboration',
      tags: 'MongoDB, Publishing',
      summary: 'Why a save button needs to know which version of a document you started with.',
      content:
        'Open one article in two tabs. Change the title in the first and the last paragraph in the second. Save both, then check the title. If the old heading has returned, the second tab quietly undid the first edit.\n\nOne way to handle this is to give each document a revision number. Both tabs read revision 12. The first save asks the database to update revision 12 and advance it to 13 in the same operation. The second save can no longer match the original revision.\n\nThat solves half the problem. The person in the second tab still has a paragraph worth keeping. A useful conflict message leaves the text available to copy and offers a way to load the current version.\n\nFor a small portfolio, one revision across the site is simple. It also means an unrelated project edit can interrupt a blog save. That’s a trade-off I’d revisit if several writers started working at once.',
      url: '',
      published: true
    },
    {
      title: 'A search worth bookmarking',
      slug: 'bookmarkable-search',
      cover: 'print-bookmarks',
      tags: 'Search, React, Design',
      summary: 'Try the copy-and-paste test before deciding where a filter should live.',
      content:
        'Suppose a classmate asks which projects use React. I could send the whole archive and explain which filter to pick. I’d prefer to send the archive with React already selected.\n\nOn this site, /projects?tag=React is enough. The browser reads the topic from the address and compares it with each project’s tags. The text query can narrow that selection further.\n\nMy rule of thumb is to save the parts of a view that matter to someone opening a link. A selected topic matters. The position of the cursor in the search box probably doesn’t.\n\nThere’s a privacy cost too. URLs can end up in history, screenshots and server logs. This is a useful pattern for a public topic list. I’d think twice before putting a private customer search there.',
      url: '',
      published: true
    },
    {
      title: 'How a title becomes an illustration',
      slug: 'title-to-illustration',
      cover: 'print-artwork',
      tags: 'SVG, Design, TypeScript',
      summary: 'Drawing repeatable artwork for a list and a detail page with one small number.',
      content:
        'Calling a random function while rendering an illustration is fun until you open the article. Suddenly the mountains are in a different place. Refresh the page and they move again.\n\nThe cover renderer starts with a seed. It reads the characters in the title, summary, tags and body, mixing each one into an integer. The drawing can use that integer to choose positions and colours in a repeatable way.\n\nThe archive has a different problem. Sending every article to the browser just to draw a thumbnail would waste bandwidth. The server can calculate the seed first and include it alongside the short summary.\n\nOne consequence is easy to miss. Correcting a typo can change the seed. For a piece that needs the exact same image across revisions, a saved illustration is a better fit.',
      url: '',
      published: true
    },
    {
      title: 'Designing the minute after sign-up',
      slug: 'after-sign-up',
      cover: 'print-timer',
      tags: 'Authentication, Design',
      summary: 'What a verification screen can do while someone is looking for an email.',
      content:
        'There are two screens in an email verification flow that I can’t design. One is the inbox. The other is whatever the user sees when they switch back to the browser.\n\nThat makes a little repetition valuable. Show the destination address so someone can spot a typo. Let them return to the previous step without starting the whole form again. Accept a pasted code in one action.\n\nThe timer beside a resend button is easy to misunderstand. It describes when another message can be requested. The code itself has a separate expiry. Give those two events different labels.\n\nA practical test is to complete sign-up on a phone, switching to the mail app and back. Then try again with a mistyped address. The second trip often reveals more about the form than the first.',
      url: '',
      published: true
    },
    {
      title: 'What an empty sitemap says',
      slug: 'empty-sitemap',
      cover: 'print-outage',
      tags: 'SEO, Next.js',
      summary: 'An empty collection and an unreachable database need different responses.',
      content:
        'Imagine a site with ten posts. During a database restart, the sitemap route asks for the list and gets an error. A convenient fallback would be to turn that error into an empty array.\n\nThe resulting XML might be perfectly valid. It would also describe a site where every article had disappeared. A crawler has no way to tell what happened behind the scenes.\n\nThe sitemap here returns a temporary 503 response when it can’t read the published site. A Retry-After header suggests trying again in a minute. A successful read with zero articles still produces a normal sitemap with the main pages.\n\nThese are two separate tests worth keeping. Start with a genuinely empty collection, then try an unavailable API. The number of article links may be identical, but the status codes should tell different stories.',
      url: '',
      published: true
    },
    {
      title: 'Testing a layout with difficult text',
      slug: 'difficult-text',
      cover: 'print-layout',
      tags: 'Design, Accessibility',
      summary: 'Three small edits that reveal where a card or form will break on a narrow screen.',
      content:
        'A short project title can make almost any card look balanced. My first layout test is to replace it with a question that takes three lines. The action at the bottom should still read as part of that card.\n\nNext comes a long string without spaces, such as a repository path. If the whole page scrolls sideways, inspect the smallest flex or grid child that contains the string. Allowing it to shrink and giving the text a place to wrap often fixes the actual problem.\n\nFinally, zoom in. Check that labels stay next to their inputs and that a sticky footer leaves room to read the last field. Try reaching the action with the keyboard.\n\nThese checks take a few minutes and work with the browser alone. I like keeping the awkward examples around until the layout is finished.',
      url: '',
      published: true
    },
    {
      title: 'A quieter way to refresh a page',
      slug: 'quiet-page-updates',
      cover: 'print-polling',
      tags: 'Express, Next.js',
      summary:
        'How a waiting request can keep an article current without repeatedly downloading the whole page.',
      content:
        'Most of the time an open article is exactly as it was a second ago. Asking for the entire article every second would spend a lot of effort proving that nothing happened.\n\nWith long polling, the browser tells the server which revision it has. The server can hold the request open until the revision changes or the wait expires. When the wait ends without a change, the browser can ask again.\n\nA change notification can be tiny. The browser already knows which page is open, so it can fetch the current view using the ordinary page route. That keeps the rules for deciding what is public in one place.\n\nThe cost moves to open connections. Before using this pattern on a larger site, I’d measure concurrent readers, hosting timeouts and how quickly disconnected clients retry.',
      url: '',
      published: true
    },
    {
      title: 'Writing a project page someone can use',
      slug: 'writing-project-notes',
      cover: 'print-notebook',
      tags: 'Writing, Publishing',
      summary:
        'A practical outline for explaining a small build while the decisions are still fresh.',
      content:
        '“Built with Next.js and MongoDB” tells a reader what is in the repository. It leaves out the reason to open it. I like to start with a small situation a reader can picture.\n\nTake an application switcher. An administrator is editing a record, switches applications and still has the old record ID in the address bar. What should the next screen show?\n\nNow there’s a decision to explain. Keep the person in the same section and drop the record-specific part of the URL. Link to the relevant code so a reader can follow the transition.\n\nI’d finish with a way to check the behaviour. Open an individual record, change applications and inspect the address. A reader can now evaluate the work even if they have never used the framework.',
      url: '',
      published: true
    }
  ]
};
