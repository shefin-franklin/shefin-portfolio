import Link from 'next/link';
import { LegalPage } from '@/components/showcase/legal';

export const metadata = {
  title: 'Privacy Policy',
  description:
    'How this site handles accounts, email, short links and QR codes, and how to delete your account.'
};

export default function PrivacyPolicy() {
  return (
    <LegalPage title={metadata.title}>
      <p>
        You can read Shefin Franklin’s projects and blog without an account. This policy also covers
        the publishing dashboard, link pages, short links, QR codes and application accounts hosted
        here. See <Link href='#account-deletion'>how to delete your account</Link>.
      </p>
      <h2>Document, image and data tools</h2>
      <p>
        PDF Studio, Image Studio, CSV Studio, InvoiceCraft and SplitLedger process files in your
        browser. If you save client details in InvoiceCraft, they remain in that browser profile
        until you remove them or clear site data.
      </p>
      <p>
        <Link href='/tools/resume'>ResumeForge</Link> saves one draft in this browser by default,
        even after you sign out. Clear it or turn off autosave on shared devices. Job descriptions
        stay in memory during editing. Backups contain your resume details and may include a photo.
        Publishing stores a snapshot on our server and may store its photo on Cloudinary. Anyone
        with the link or QR code can read and download the snapshot, including your contact details.
        Further edits stay local until you publish again. Revoking the link or deleting your account
        removes access through that link. Copies already downloaded may remain.
      </p>
      <p>
        Certificate Studio reads your CSV in the browser. Issuing a batch saves recipient names,
        certificate titles, dates, issuer details and verification identifiers in your account.
        Anyone with an individual verification link can read that certificate’s details. Revoking
        the batch or deleting your account removes those records. Copies of downloaded files may
        still exist.
      </p>
      <h2>FormForge</h2>
      <p>
        When you submit a form we store your name, email, answers, uploaded file and any quiz score.
        The form owner and their team can read and export responses. Owners can grant API access to
        response data excluding attachments. Email alerts go to the owner. Configured webhooks
        receive the form and response identifiers and submission time. Certificate verification
        links reveal the recipient name, title, issuer and date. Contact the form owner to remove a
        submission. Deleting a response or form revokes the associated certificates. Downloads may
        remain.
      </p>
      <p>
        A draft may be kept in this browser tab during sign-in. Saved forms and responses remain
        until removed by the owner or the owner’s account is deleted. Banners can be stored on
        Cloudinary. Anyone with a published link can open the form, including through an embed.
      </p>
      <h2>EventForge</h2>
      <p>
        Anyone with a published event link can see its details, banner, host, public contact and
        participation totals. Listed events also appear in discovery. When you register, the site
        stores your name, account email, answers, ticket status, attendance and any feedback you
        provide. The owner and organizers can view and export these records. Feedback includes your
        name. Volunteers can see totals and the name on a successful check-in.
      </p>
      <p>
        Camera frames stay in the browser. Confirming entry sends the code to the API. Anyone with a
        certificate verification link can view the participant name, event, issuer and date. Event
        emails may include confirmations, reminders and changes. Razorpay handles payment details on
        its checkout page. We store the payment link reference and status. Contact the host for
        refunds.
      </p>
      <p>
        Deleting your account removes your registrations, associated certificates and team roles, as
        well as events you own. This does not remove copies previously downloaded by organizers or
        records held by the payment provider.
      </p>
      <h2>Link pages</h2>
      <p>
        The <Link href='/link-in-bio'>link page builder</Link> stores a draft in your account.
        Publishing shares your chosen name, username, logo or photo, banner, bio and visible links.
        Search indexing is optional. People can still share a public URL, and search engines and
        messaging apps may keep copies of earlier versions. Unpublish to take your page offline.
      </p>
      <p>
        The builder shows total views and link clicks, including repeat visits. These counters store
        no visitor identifiers. The page skips counting when Do Not Track or Global Privacy Control
        is enabled. Administrators can see report counts and the latest reason and hide a page.
        Deleting your account removes your page, draft, reports and counts. After first publication,
        earlier usernames redirect to your current page while it is public. We keep reserved
        usernames after account deletion so another account cannot take over links or QR codes.
        Messaging apps may cache your public logo or photo, banner, name and username in link
        previews.
      </p>
      <h2>Saved posts and projects</h2>
      <p>
        When you bookmark a post or project, we store its page path in your portfolio account to
        sync it across devices. Your list is private. If an entry becomes unavailable, its path can
        remain saved. You can remove a bookmark, clear the list in My account or delete your account
        to remove all bookmarks.
      </p>
      <h2>Visiting the portfolio</h2>
      <p>
        Hosting providers process requests including your IP address and the page you visit. The
        server uses request information to limit repeated attempts. When enabled, Sentry receives
        error reports and performance data to help diagnose problems. Links to GitHub and other
        sites take you to services with their own privacy policies.
      </p>
      <p>
        We count page views and first views per tab using temporary browser storage. Analytics store
        daily page totals for 90 days without visitor identifiers. We skip counting when Do Not
        Track or Global Privacy Control is enabled. Contact messages, names and email addresses are
        available to portfolio administrators for up to 180 days to handle enquiries. Mailtrap
        processes your email address and our response to deliver replies. We keep up to 20 replies
        with each enquiry until it expires or is deleted.
      </p>
      <h2>Short links</h2>
      <p>
        Short links are public. Anyone with a link can see its destination. Avoid private addresses,
        access tokens and personal information. We store the destination, settings, creation time
        and a total click count. The shortener does not keep a list of visitors.
      </p>
      <p>
        Guest links expire after seven days. You can remove yours from the result screen before
        leaving. The server clears expired guest destinations during its hourly cleanup. Signed-in
        links stay in your account, including after expiry, until you delete the link or the account
        is removed. We keep the slug reserved after removal so an old address cannot be reassigned.
      </p>
      <h2>QR codes</h2>
      <p>
        Direct codes contain the information you enter. Anyone who scans one can read it. In the QR
        studio, your browser encrypts online content before sending it to our server. We store the
        encrypted content, verification hashes, account identifier, creation date, access settings
        and aggregate open counts. Your code name is stored in plain text. Choose a name without
        personal details. We remove content on revocation, account deletion or the last allowed
        open. Timed codes stop opening at expiry and are deleted during database cleanup. Pausing a
        code keeps the data and its original expiry.
      </p>
      <p>
        If you use the QR API, our server processes your content, logo and any code password over
        HTTPS. It returns direct images without saving the content and encrypts online content
        before storing it. We store API key hashes, names, permissions and dates with your account.
        Revoking a key ends its access. Online codes keep working until you revoke them or reach a
        limit.
      </p>
      <p>
        The public QR image link includes your text in the URL. Browser history and hosting logs may
        contain that text, so only use this link for public information.
      </p>
      <p>
        Anyone with the scan link can open the code unless you set a password. Links may appear in
        browser history or hosting logs. Share the password separately. The QR service does not keep
        a list of people who opened a code.
      </p>
      <p>
        When you choose WhatsApp, we pass the shared link to WhatsApp. Messaging services may cache
        previews, including the short link and the destination hostname, after you change or remove
        a link.
      </p>
      <h2>Accounts and email</h2>
      <p>
        If you choose Google or GitHub, we request your provider ID, name and verified email address
        to sign you in. We store the linked ID with your account and discard provider access tokens
        after checking your identity. Temporary sign-in cookies and challenges expire after five
        minutes. You can disconnect a provider under Security after setting a password.
      </p>
      <p>
        Each application keeps its own accounts. We generate a logo from the first letter or digit
        of your name when you sign up. New link page drafts start with that mark. You can change it
        before publishing. Your bio and website stay in your account. Your browser crops and resizes
        profile images before upload. When enabled, Cloudinary stores and delivers photos and
        banners. We show account images only to you until you choose to share them. Anyone with a
        signed image link can view the image while it remains stored. You can remove them in My
        account. You can also copy your logo and banner into a link page draft and publish them.
        Editing or removing the account originals leaves the published copies unchanged. We request
        deletion of unused Cloudinary images after a short delay. Cached copies may remain
        temporarily. The service stores your name, email address, a salted password hash,
        verification status, role and session information. Authorised staff can manage access and
        send account messages. Mailtrap processes the recipient address and message to deliver
        invitations, codes and other account emails. We store the browser description for active
        sessions and retain activity records including account email, action and time for 90 days.
        Authenticator keys are encrypted and recovery codes are hashed. You can check how many codes
        remain in Security. Replacing them invalidates the previous set and signs you out on every
        device.
      </p>
      <p>
        We save your newsletter preference only if you opt in. You can unsubscribe by clearing the
        email updates option in My account and saving your profile.
      </p>
      <h2 id='account-deletion'>Delete your account</h2>
      <p>
        Open <Link href='/auth/account'>My account</Link> for the portfolio or sign in to the
        specific app you want to leave. Choose <strong>Security → Delete account</strong>. Enter
        your current password. If you only sign in with Google or GitHub, request a deletion code by
        email instead. The code expires in 10 minutes. If two-factor authentication is on, enter an
        authenticator or recovery code as well. Type <strong>DELETE</strong> and select{' '}
        <strong>Delete permanently</strong>. You can cancel before this final step.
      </p>
      <p>
        Deletion is permanent. We remove your profile, sign-in credentials, connected provider IDs,
        security settings and newsletter preference. All sessions for that account end. Deleting
        your portfolio account also removes your saved short-link destinations and online QR codes.
        We keep removed slugs reserved. We temporarily keep internal identifiers to check for
        outstanding data and retry interrupted cleanup. Older accounts may use an email address as
        an identifier.
      </p>
      <p>
        Other apps, your Google or GitHub account, guest links and direct QR codes are unaffected.
        We cannot erase downloaded files, copies others saved or third-party previews. Security
        activity, including your email address, expires after 90 days. Contact enquiries and replies
        are separate and kept for up to 180 days. Shared workspace records and published work remain
        until removed separately.
      </p>
      <p>
        Owner and admin accounts require help from the site owner. If you cannot sign in or need
        other records removed, contact your application administrator or use the{' '}
        <Link href='/#contact'>portfolio contact form</Link> to request help. Never send a password
        or verification code.
      </p>
      <h2>Cookies and browser storage</h2>
      <p>
        A session cookie keeps you signed in for up to seven days. Sign out to end the session.
        Cookies and browser storage also remember preferences such as your colour palette. Clearing
        site data can reset these preferences and sign you out.
      </p>
      <h2>Drafts and published work</h2>
      <p>
        The database stores workspace records, submissions and editorial changes. Staff with the
        relevant permissions can review drafts. Published text, links and covers are public and may
        appear in search results and shared previews. Copies may remain on other services after an
        entry is removed. Automatic portfolio snapshots expire after 30 days. The editor saves
        unfinished work in this tab until you discard or save it, or close the tab.
      </p>
      <h2>Cover images</h2>
      <p>
        Blog and project covers use built-in illustrations. Automatic selection runs locally without
        sending draft text to an external image service.
      </p>
      <h2>Retention and requests</h2>
      <p>
        Sign-up and deletion codes expire after 10 minutes, password reset links after 15 minutes
        and account invitations after 24 hours. To request access, correction or deletion, contact
        your application administrator or use the <Link href='/#contact'>portfolio contact</Link> to
        ask for a private channel. Keep account details out of public issues. Never send passwords
        or verification codes.
      </p>
    </LegalPage>
  );
}
