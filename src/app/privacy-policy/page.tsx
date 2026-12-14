import Link from 'next/link';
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
      <h2>Accounts and email</h2>
      <p>
        Each application keeps its own accounts. The service stores your name, email address, a
        salted password hash, verification status, role and session information. Authorised staff
        can manage access and send account messages. Mailtrap processes the recipient address and
        message to deliver invitations, codes and other account emails.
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
        entry is removed.
      </p>
      <h2>Cover images</h2>
      <p>
        Choosing a bundled illustration keeps your draft on this site. The ChatGPT prompt is built
        in your browser. If you paste it into ChatGPT, its privacy settings apply. Uploaded covers
        are cropped and stored on this site. If an editor requests paid AI covers, the service sends
        the title, tags, summary and up to the first 1,800 characters of the entry to OpenAI. Leave
        private information out of those fields. Unselected suggestions expire after 24 hours. Saved
        images can remain with editorial records.
      </p>
      <h2>Retention and requests</h2>
      <p>
        Sign-up codes expire after 10 minutes, password reset links after 15 minutes and account
        invitations after 24 hours. Account and workspace records remain until removed. To request
        access, correction or deletion, contact your application administrator or use the{' '}
        <Link href='/#contact'>portfolio contact</Link> to ask for a private channel. Keep account
        details out of public issues. Never send passwords or verification codes.
      </p>
    </LegalPage>
  );
}
