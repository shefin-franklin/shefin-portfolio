import { labProjects } from './lab-projects.ts';
import { splitEntry, csvEntry } from './data-projects.ts';
import { gradeEntry } from './grade-project.ts';
import { bioEntry } from './bio-project.ts';
import { shortenerEntry } from './shortener-project.ts';
import { qrEntry } from './qr-project.ts';
import { defaultChristmas, defaultLinkedIn, type Portfolio } from './portfolio-schema.ts';

// Public content only. Used before the first save and when the API is offline.
export const initial: Portfolio = {
  christmas: { ...defaultChristmas },
  maintenance: false,
  revision: 0,
  name: 'Shefin Franklin',
  bio: 'I’m a first-year B.Tech student at the College of Engineering Trivandrum. I build web apps with TypeScript and write about the small decisions behind them, from a sign-in form to a publishing workflow.',
  github: 'https://github.com/shefin-franklin',
  linkedin: defaultLinkedIn,
  socialLinks: [],
  college: 'College of Engineering Trivandrum',
  degree: 'B.Tech · First year',
  contact: 'Visit my GitHub profile',
  contactUrl: 'https://github.com/shefin-franklin',
  projects: [
    { ...shortenerEntry },
    { ...qrEntry },
    { ...gradeEntry },
    { ...bioEntry },
    { ...splitEntry },
    { ...csvEntry },
    ...labProjects.map((item) => ({ ...item })),
    {
      title: 'My portfolio and publishing dashboard',
      slug: 'personal-portfolio',
      cover: 'code',
      tags: 'Next.js, TypeScript, MongoDB',
      summary:
        'A home for my projects and writing, with a custom publishing tool built using Next.js, TypeScript and MongoDB.',
      content:
        'This site has two audiences. Readers can browse short project notes and articles without an account. Owners and admins have a private workspace for preparing drafts, choosing illustrations and reviewing changes.\n\nNext.js renders each public page from a published version stored through Express and MongoDB. A separate summary keeps long articles out of the search results until you open one.\n\nTry changing the palette, opening a project and following a topic back to the archive. The colour choice travels with you.\n\nThe most useful boundary in this project is the one between a draft and a public page. A search engine, a link preview and a person reading the blog all need the same answer about whether an article exists. Each of those views starts with the published collection.\n\nThere’s a small detail you can check without signing in. Pick a project from the home page, open its source link, then return to the full archive. The featured card, detail page and archive all describe one record. A change to that record only needs to be made once.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio',
      published: true
    },
    {
      title: 'One dashboard for multiple applications',
      slug: 'application-workspace',
      cover: 'workspace',
      tags: 'Next.js, MongoDB',
      summary:
        'One dashboard for managing separate user directories, products and login accounts across apps.',
      content:
        'What happens when I switch applications while editing a user? The record belongs to the previous app, so carrying its link into the next one could open the wrong profile.\n\nThe switcher keeps list pages open and drops record IDs. On the server, every request checks that the signed-in administrator owns the selected app before loading its records.\n\nConsider a portfolio and a course planner with the same email address registered in both. Changing a display name in the planner should leave the portfolio profile alone. The application identifier gives the server enough context to look up the right membership.\n\nThe browser also has to respect that separation. A useful regression test is to search the first directory, open a record and switch applications while the request is still loading. Wait for both responses. The heading, result count and visible names should all describe the newly selected application.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/server/src/controllers/applications.ts',
      published: true
    },
    {
      title: 'Email verification and account recovery',
      slug: 'email-verification',
      cover: 'mail',
      tags: 'Express, TypeScript',
      summary:
        'A six-digit sign-up flow with email delivery, resend timers and one-time password reset links.',
      content:
        'The sign-up form keeps the details in place while the user checks their inbox. It accepts a pasted six-digit code and shows when another email can be requested.\n\nThe API stores a signature of the code. A successful check removes the challenge, and an expired code cannot be reused.\n\nThere are two clocks in the sign-up screen. After a minute the reader can request another message. The original code has a ten-minute lifetime unless it is replaced or used. Explaining both timers matters when mail delivery is slow.\n\nOne detail I like is how the form handles a leading zero. A code such as 038214 is a six-character string. Converting it to a number would silently lose the first character.\n\nThe integration tests substitute a local mail provider. That makes it possible to exercise successful delivery and provider errors without sending a real person a verification email.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/server/src/services/verification.ts',
      published: true
    },
    {
      title: 'Recovering unpublished portfolio changes',
      slug: 'editorial-review',
      cover: 'tiles',
      tags: 'Publishing, TypeScript, React',
      summary:
        'Compare earlier submissions with the live portfolio before deciding which edits to keep.',
      content:
        'When the dashboard switched to direct publishing, some articles were still waiting for review. Publishing every pending change would have exposed unfinished drafts. Deleting the queue would have lost that work.\n\nThe dashboard keeps those submissions private. Owners and admins can compare an earlier submission with the current page, then apply it or discard it. A change to a blog post leaves the project list alone.\n\nFor example, adding a post at the top pushes every other post down one row. The comparison matches posts by slug and checks the order of the posts they have in common. That keeps the new post in focus.\n\nWhat if someone edits the page during that comparison? The API checks the saved revision before applying a submission. If the revision changed, the person making the decision can refresh and compare the latest version.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/portfolio/admin/review-queue.tsx',
      published: true
    },
    {
      title: 'Live updates for open portfolio pages',
      slug: 'live-portfolio',
      cover: 'cloud',
      tags: 'Next.js, Express, MongoDB',
      summary: 'A small revision number keeps open pages in sync with the publishing dashboard.',
      content:
        'Imagine fixing a project summary while the home page is open on another screen. The page already has almost all the data it needs. It only needs to know when the published version changes.\n\nThe client sends the revision it last saw. The server can wait for a change before replying. When a newer version appears, the page asks Next.js for fresh content.\n\nA useful test is to keep a list and an article open together. After an edit, check both the short description in the list and the full article.\n\nThe API holds a request for up to twenty seconds. A save on the same server can notify waiting readers right away. While anyone is waiting, the server also checks the database every five seconds, which catches changes made by another server.\n\nOn the client, leaving the page cancels the pending request. If the connection fails, the current article stays on screen and the client waits before trying again. You can watch this behaviour in the Network panel by filtering for “updates” and briefly switching the browser offline.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/portfolio/live-portfolio.tsx',
      published: true
    },
    {
      title: 'A local SVG illustration system',
      slug: 'illustration-generator',
      cover: 'orbit',
      tags: 'SVG, Design, TypeScript',
      summary: 'Repeatable SVG compositions for posts and projects that have no screenshot.',
      content:
        'An email flow is hard to capture in one screenshot. A simple illustration can suggest the subject without exposing a real inbox.\n\nThe cover system turns the writing into a numeric seed. Drawing functions use that value to vary the composition. A card and its detail page can reproduce the same artwork even when the card only has a summary.\n\nThe editor also offers a variation control. It lets an author try a different arrangement while keeping the title and article untouched.\n\nThe browser draws the artwork with SVG. A palette can suggest a design article, an envelope can introduce an email flow and a network diagram can accompany a post about distributed systems. The author can override a suggestion when a word has more than one meaning.\n\nThe most revealing comparison is between the smallest preview in the editor and the largest public cover. An attractive pattern can turn into visual noise at thumbnail size. A recognisable silhouette and a few large areas of colour survive that change in scale.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/portfolio/generated-cover.tsx',
      published: true
    },
    {
      title: 'A searchable archive with shareable filters',
      slug: 'reading-archive',
      cover: 'links',
      tags: 'React, Next.js, Search',
      summary: 'Topic filters and a search field that turn a reading list into a shareable link.',
      content:
        'I wanted to send someone a short list of related articles without copying every address. The archive stores the search and selected topic in the URL.\n\nThe browser filters summaries by title, topic and description. Each search word must match, so adding another word narrows the list.\n\nTry searching for “web” and then choosing a topic. Copy the address into a fresh tab and compare the results.\n\nFor example, /projects?tag=React opens the React selection directly. A reader can then enter “archive” to narrow it down. Removing the search text should restore all React results and leave the topic selected.\n\nThe search works on the summaries already needed for the cards. A word hidden deep in an article may therefore produce no match. For a small portfolio that is a useful constraint because the visible card can usually explain why it appeared in the results.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/portfolio/browser.tsx',
      published: true
    },
    {
      title: 'A sitemap that follows publication status',
      slug: 'publishing-sitemap',
      cover: 'network',
      tags: 'SEO, Next.js, Publishing',
      summary: 'A sitemap built from the same published records readers see in the archives.',
      content:
        'A new article should have an address that search engines can discover as soon as an editor publishes it. A hand-maintained list would add another step to every release.\n\nThe sitemap route reads published projects and articles, then combines their slugs with the site origin. Drafts stay out of that list.\n\nThe failure case matters here. When the publishing API is unavailable, the route can signal a temporary problem instead of presenting a successful but empty archive.\n\nOpen /sitemap.xml and compare the addresses with the public project and blog indexes. With ten published entries in each collection, the expected total is twenty-three URLs. The extra three belong to the home page and the two collection pages.\n\nThe route deliberately excludes dashboards and account pages. It also avoids listing every combination of search and tag filters. Those links change how the archive is viewed, while each article still has one preferred address.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/app/sitemap.xml/route.ts',
      published: true
    },
    {
      title: 'Application account and invitation manager',
      slug: 'account-directory',
      cover: 'database',
      tags: 'React, Authentication, TypeScript',
      summary:
        'An application-specific account table with invitation, editing and access controls.',
      content:
        'When someone needs help signing in, the first question is which application their account belongs to. The directory keeps account actions inside the selected workspace.\n\nThe table provides a starting point for opening an individual record, checking its status and updating details. An invitation sends the new user a link to set their own password.\n\nA useful design constraint is that the operator should be able to complete the entire invitation without ever knowing the user’s password.\n\nA pending invitation is different from an active account. An operator needs to know whether the recipient has completed setup before deciding to send another invitation or a password reset. Showing that state alongside the person’s identity saves a trip through several forms.\n\nThere is a second distinction between confirming an email address and granting a staff role. A person can own the address and still have no permission to publish. Keeping those decisions separate lets the same directory support readers and the editorial team.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/authentication/admin/account-manager.tsx',
      published: true
    },
    {
      title: 'Social cards for every published page',
      slug: 'social-preview-cards',
      cover: 'landscape',
      tags: 'SEO, Design, Next.js',
      summary: 'Page-specific previews for links shared outside the portfolio.',
      content:
        'A link to an article should tell the recipient more than the name of the site. Each page builds a title, a short description and an image from its own entry.\n\nThe metadata follows the public URL. Each shared link gets a preview card with the entry title and section.\n\nTo check the result, compare the image and description in the page source for two different articles. That also helps separate a metadata mistake from an old preview cached by a messaging app.\n\nOpen /share/blog/useful-project-urls directly to see the image a messaging client can fetch. The card places the site name and section above the heading. Long titles get a smaller type size so more of the question fits in the available space.\n\nA project can share its slug with a blog post. Including the section in the image path keeps those cards distinct. A request for an unpublished or unknown slug should return a missing page, just like the article itself.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/app/share/[...parts]/route.tsx',
      published: true
    }
  ],
  blog: [
    {
      title: 'Why a saved colour palette can flash on reload',
      slug: 'one-palette-across-pages',
      cover: 'palette',
      tags: 'Design, Next.js',
      summary:
        'How the portfolio remembers a colour choice when you open a post or refresh the page.',
      content:
        'Try choosing a palette on the home page, then open a project in a new tab. The first thing to look for is a flash of the default colours. That can happen if the browser has to wait for JavaScript to apply a saved preference.\n\nHere the palette lives in a cookie. Next.js reads it before returning the page and adds the theme to the root element. The header, form fields and cards all inherit the same colour variables.\n\nLight and dark mode are a separate choice. That lets me keep a favourite palette while following the appearance of my device.\n\nHere is a way to make a brief colour flash easier to spot. Choose a palette with a distinctive background. In the browser’s developer tools, slow down the network, turn off the cache and reload. Watch the first background that appears, before the page becomes interactive.\n\nIf the first frame is wrong, inspect the HTML response. Does the root element already contain the chosen theme? If it does, check when the matching CSS arrives. If it doesn’t, check whether the request included the preference cookie. Those observations help separate a styling problem from a missing preference.\n\nOne last test is to choose a palette and open a private window. The new window should use its own preferences. That is a useful reminder that this choice belongs to a browser and may be different on another device.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/app/layout.tsx',
      published: true
    },
    {
      title: 'A project URL that survives a rewrite',
      slug: 'useful-project-urls',
      cover: 'links',
      tags: 'Publishing, Next.js',
      summary:
        'A small publishing decision that lets me rewrite a project title without breaking a shared link.',
      content:
        'A project title often changes while I write about it. If the URL comes directly from the title every time I save, a small edit can break a link someone bookmarked.\n\nThe editor keeps a separate field for the slug. For example, the email verification project lives at /projects/email-verification. I can change its heading and leave that address alone.\n\nBefore publishing, the API checks for duplicate slugs within the section. A post and a project can share a slug because their paths start with different words.\n\nSuppose the first title is “Adding OTP to my app”. A month later the project includes resend handling and password recovery. A title such as “Email verification and account recovery” reflects the new scope. The shorter slug email-verification still describes the central problem.\n\nA published slug deserves more care than an unpublished one. Before changing it, check the home page, the sitemap, links in other articles and any README that points to the page. Someone else’s bookmark is the one link you cannot update yourself.\n\nIf moving the page is unavoidable, keep a redirect from the old path and test it from a fresh browser session. A canonical tag can tell a search engine which URL you prefer. It won’t help a reader who reaches a missing page through an old message.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/server/src/shared/portfolio-schema.ts',
      published: true
    },
    {
      title: 'When two editors open the same draft',
      slug: 'two-editors-one-draft',
      cover: 'workspace',
      tags: 'MongoDB, Publishing',
      summary: 'Why a save button needs to know which version of a document you started with.',
      content:
        'Open one article in two tabs. Change the title in the first and the last paragraph in the second. Save both, then check the title. If the old heading has returned, the second tab quietly undid the first edit.\n\nOne way to handle this is to give each document a revision number. Both tabs read revision 12. The first save asks the database to update revision 12 and advance it to 13 in the same operation. The second save can no longer match the original revision.\n\nThat solves half the problem. The person in the second tab still has a paragraph worth keeping. A useful conflict message leaves the text available to copy and offers a way to load the current version.\n\nFor a small portfolio, one revision across the site is simple. It also means an unrelated project edit can interrupt a blog save. That’s a trade-off I’d revisit if several writers started working at once.\n\nThere is another detail that makes this test worthwhile. Try saving both tabs almost simultaneously. Reading the revision in application code and writing the document in a second step leaves time for both requests to read 12. The database write itself needs the revision in its filter.\n\nWhen that filter matches nothing, the API can return 409 Conflict. For a writer, the most useful part of the response is what happens next. Can they compare their paragraph with the latest copy, keep the useful parts and deliberately save again?',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/server/src/controllers/portfolio.ts',
      published: true
    },
    {
      title: 'A search worth bookmarking',
      slug: 'bookmarkable-search',
      cover: 'tiles',
      tags: 'Search, React, Design',
      summary: 'Try the copy-and-paste test before deciding where a filter should live.',
      content:
        'Suppose a classmate asks which projects use React. I could send the whole archive and explain which filter to pick. I’d prefer to send the archive with React already selected.\n\nOn this site, /projects?tag=React is enough. The browser reads the topic from the address and compares it with each project’s tags. The text query can narrow that selection further.\n\nMy rule of thumb is to save the parts of a view that matter to someone opening a link. A selected topic matters. The position of the cursor in the search box probably doesn’t.\n\nThere’s a privacy cost too. URLs can end up in history, screenshots and server logs. This is a useful pattern for a public topic list. I’d think twice before putting a private customer search there.\n\nThere is a small trap when clearing a search. If a reader has selected React and typed “archive”, clearing the text should leave the React filter intact. A separate “Clear filters” action can remove both. The difference becomes visible when the search returns zero results.\n\nTry opening a filtered link on a narrow phone. A row of topics can wrap out of view and leave a short list with no obvious explanation. The selected topic and a clear way to remove it are as important as the results themselves.\n\nMy final check is to reload that empty result. The query, the selection and the recovery action should survive the trip together.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/portfolio/browser.tsx',
      published: true
    },
    {
      title: 'How a title becomes an illustration',
      slug: 'title-to-illustration',
      cover: 'landscape',
      tags: 'SVG, Design, TypeScript',
      summary: 'Drawing repeatable artwork for a list and a detail page with one small number.',
      content:
        'Calling a random function while rendering an illustration is fun until you open the article. Suddenly the mountains are in a different place. Refresh the page and they move again.\n\nThe cover renderer starts with a seed. It reads the characters in the title, summary, tags and body, mixing each one into an integer. The drawing can use that integer to choose positions and colours in a repeatable way.\n\nThe archive has a different problem. Sending every article to the browser just to draw a thumbnail would waste bandwidth. The server can calculate the seed first and include it alongside the short summary.\n\nOne consequence is easy to miss. Correcting a typo can change the seed. For a piece that needs the exact same image across revisions, a saved illustration is a better fit.\n\nConsider a cover with three possible arrangements of dots. A seed of 17 leaves a remainder of 2 when divided by 3. A seed of 18 gives 0. Those tiny numbers are enough to pick different arrangements from a list while keeping each result repeatable.\n\nThere is a limit to what a seed can tell you. Two unrelated articles can get the same arrangement. That is fine for a decorative pattern. It would be a poor way to identify an article in a database.\n\nTo check the renderer, open the same entry in two windows at different widths. Compare the main shapes first. They should keep their relative positions even as the drawing scales.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/portfolio/entries.ts',
      published: true
    },
    {
      title: 'Designing the minute after sign-up',
      slug: 'after-sign-up',
      cover: 'mail',
      tags: 'Authentication, Design',
      summary: 'What a verification screen can do while someone is looking for an email.',
      content:
        'There are two screens in an email verification flow that I can’t design. One is the inbox. The other is whatever the user sees when they switch back to the browser.\n\nThat makes a little repetition valuable. Show the destination address so someone can spot a typo. Let them return to the previous step without starting the whole form again. Accept a pasted code in one action.\n\nThe timer beside a resend button is easy to misunderstand. It describes when another message can be requested. The code itself has a separate expiry. Give those two events different labels.\n\nA practical test is to complete sign-up on a phone, switching to the mail app and back. Then try again with a mistyped address. The second trip often reveals more about the form than the first.\n\nHere is the copy I’d try above a code field. “We sent a six-digit code to your email. It expires in ten minutes.” Under the field, a separate line can say “Send another code in 42 seconds.” Now the reader knows what the countdown is measuring.\n\nThere is a small accessibility detail hiding in that second sentence. Reading out every second through a live region would interrupt someone using a screen reader. Announcing that another message is available when the timer finishes gives the same useful information with far fewer interruptions.\n\nFinally, paste a code that begins with zero. If only five digits appear, something has treated an identifier as a number.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/authentication/auth-form.tsx',
      published: true
    },
    {
      title: 'What an empty sitemap says',
      slug: 'empty-sitemap',
      cover: 'network',
      tags: 'SEO, Next.js',
      summary: 'An empty collection and an unreachable database need different responses.',
      content:
        'Imagine a site with ten posts. During a database restart, the sitemap route asks for the list and gets an error. A convenient fallback would be to turn that error into an empty array.\n\nThe resulting XML might be perfectly valid. It would also describe a site where every article had disappeared. A crawler has no way to tell what happened behind the scenes.\n\nThe sitemap here returns a temporary 503 response when it can’t read the published site. A Retry-After header suggests trying again in a minute. A successful read with zero articles still produces a normal sitemap with the main pages.\n\nThese are two separate tests worth keeping. Start with a genuinely empty collection, then try an unavailable API. The number of article links may be identical, but the status codes should tell different stories.\n\nFor a concrete check, take a site with a home page, two indexes and ten articles. There should be thirteen addresses. Unpublish one article and the count drops to twelve. Rename another article without changing its slug and the count stays at twelve.\n\nCounting is only the beginning. A duplicate URL could hide a missing one while preserving the total. Compare the set of addresses against the published slugs and open each URL without an editor session.\n\nThat last detail matters because a signed-in administrator can sometimes see pages a crawler cannot. A sitemap is a promise about the public version of a site.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/app/sitemap.xml/route.ts',
      published: true
    },
    {
      title: 'Testing a layout with difficult text',
      slug: 'difficult-text',
      cover: 'code',
      tags: 'Design, Accessibility',
      summary: 'Three small edits that reveal where a card or form will break on a narrow screen.',
      content:
        'A short project title can make almost any card look balanced. My first layout test is to replace it with a question that takes three lines. The action at the bottom should still read as part of that card.\n\nNext comes a long string without spaces, such as a repository path. If the whole page scrolls sideways, inspect the smallest flex or grid child that contains the string. Allowing it to shrink and giving the text a place to wrap often fixes the actual problem.\n\nFinally, zoom in. Check that labels stay next to their inputs and that a sticky footer leaves room to read the last field. Try reaching the action with the keyboard.\n\nThese checks take a few minutes and work with the browser alone. I like keeping the awkward examples around until the layout is finished.\n\nOne test sentence I use is “What happens to a saved colour preference when I open this article on a second device?” It makes a good heading because the last few words can wrap awkwardly near a breakpoint.\n\nFor the opposite extreme, try a one-word title and a missing summary in a local mock-up. A design that relies on three lines of text to push an arrow into position will give itself away immediately.\n\nThe final check is to put both cards side by side. Scan the list from the first title to the next. If your eye has to hunt for the second heading, the spacing may need more attention than the font size.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/portfolio/collection.module.css',
      published: true
    },
    {
      title: 'A quieter way to refresh a page',
      slug: 'quiet-page-updates',
      cover: 'cloud',
      tags: 'Express, Next.js',
      summary:
        'How a waiting request can keep an article current without repeatedly downloading the whole page.',
      content:
        'Most of the time an open article is exactly as it was a second ago. Asking for the entire article every second would spend a lot of effort proving that nothing happened.\n\nWith long polling, the browser tells the server which revision it has. The server can hold the request open until the revision changes or the wait expires. When the wait ends without a change, the browser can ask again.\n\nA change notification can be tiny. The browser already knows which page is open, so it can fetch the current view using the ordinary page route. That keeps the rules for deciding what is public in one place.\n\nThe cost moves to open connections. Before using this pattern on a larger site, I’d measure concurrent readers, hosting timeouts and how quickly disconnected clients retry.\n\nImagine a reader who stays on a page for a minute with no edits. A one-second timer would start roughly sixty checks. A twenty-second waiting request can cover the same quiet minute with about three completed responses. The server still has work to do while those connections are open.\n\nNow publish a correction five seconds into a request. If the server knows about the change, it can reply immediately. The twenty seconds are an upper limit on a quiet wait. They do not impose a twenty-second delay on every edit.\n\nYou can see the difference in the Network panel. Look at how long a request stays pending and how little data comes back when nothing has changed.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/client/src/features/portfolio/live-portfolio.tsx',
      published: true
    },
    {
      title: 'Writing a project page someone can use',
      slug: 'writing-project-notes',
      cover: 'waves',
      tags: 'Writing, Publishing',
      summary:
        'A practical outline for explaining a small build while the decisions are still fresh.',
      content:
        '“Built with Next.js and MongoDB” tells a reader what is in the repository. It leaves out the reason to open it. I like to start with a small situation a reader can picture.\n\nTake an application switcher. An administrator is editing a record, switches applications and still has the old record ID in the address bar. What should the next screen show?\n\nNow there’s a decision to explain. Keep the person in the same section and drop the record-specific part of the URL. Link to the relevant code so a reader can follow the transition.\n\nI’d finish with a way to check the behaviour. Open an individual record, change applications and inspect the address. A reader can now evaluate the work even if they have never used the framework.\n\nHere’s how I’d condense that story into a card. “Switch applications without carrying an open customer record into the next workspace.” It describes an action and the mistake the design prevents. The details about routing can wait until someone opens the project.\n\nOne more paragraph belongs on the full page. What remains difficult? A request started before the switch could finish afterwards. That gives a curious reader a much better question to ask about the implementation.\n\nBefore publishing, I read the first and last sentences together. If one poses a problem and the other gives the reader a way to check the result, the page has a useful shape.',
      url: 'https://github.com/shefin-franklin/shefin-portfolio/blob/main/server/src/controllers/applications.ts',
      published: true
    }
  ]
};
