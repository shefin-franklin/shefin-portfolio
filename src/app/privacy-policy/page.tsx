import { SectionLink } from '@/features/portfolio/section-link';
import { LegalPage } from '../legal';

export const metadata = {
  title: 'Privacy Policy',
  description: 'How this portfolio handles visits, accounts, email, drafts and cover images.'
};

export default function PrivacyPolicy() {
  return (
    <LegalPage title={metadata.title}>
      <p>
        You can read Shefin Franklin’s projects and blog without an account. This policy also covers
        the publishing dashboard and the application sign-in pages hosted on this site.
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
        Direct codes contain the information you enter. Anyone who scans one can read it. For online
        codes, your browser encrypts the content before sending it to our server. We store the
        encrypted content, verification hashes, account identifier, creation date, access settings
        and aggregate open counts. Your code name is stored in plain text. Choose a name without
        personal details. We remove content on revocation, account deletion or the last allowed
        open. Timed codes stop opening at expiry and are deleted during database cleanup. Pausing a
        code keeps the data and its original expiry.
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
        Each application keeps its own accounts. Optional profile photos, bios and websites stay in
        the account where you save them. Your browser resizes your photo before uploading it. You
        can remove these details in My account. The service stores your name, email address, a
        salted password hash, verification status, role and session information. Authorised staff
        can manage access and send account messages. Mailtrap processes the recipient address and
        message to deliver invitations, codes and other account emails. We store the browser
        description for active sessions and retain activity records including account email, action
        and time for 90 days. Authenticator keys are encrypted and recovery codes are hashed.
      </p>
      <p>
        We save your newsletter preference only if you opt in. You can unsubscribe by clearing the
        email updates option in My account and saving your profile.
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
        Sign-up codes expire after 10 minutes, password reset links after 15 minutes and account
        invitations after 24 hours. Account and workspace records remain until removed. To request
        access, correction or deletion, contact your application administrator or use the{' '}
        <SectionLink section='contact'>portfolio contact</SectionLink> to ask for a private channel.
        Keep account details out of public issues. Never send passwords or verification codes.
      </p>
    </LegalPage>
  );
}
