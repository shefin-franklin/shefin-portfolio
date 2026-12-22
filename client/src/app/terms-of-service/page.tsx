import Link from 'next/link';
import { LegalPage } from '@/components/showcase/legal';

export const metadata = {
  title: 'Terms of Service',
  description: 'Guidelines for reading, sharing and publishing on Shefin Franklin’s portfolio.'
};

export default function Terms() {
  return (
    <LegalPage title={metadata.title}>
      <p>
        These terms cover Shefin Franklin’s portfolio, blog, publishing tools and application
        accounts hosted here. The <Link href='/privacy-policy'>Privacy Policy</Link> explains how
        the site handles personal information.
      </p>
      <h2>Reading and sharing</h2>
      <p>
        You’re welcome to link to <Link href='/projects'>projects</Link> and{' '}
        <Link href='/blog'>articles</Link>. Check the licence in each linked repository before
        reusing code or artwork. Ask the rights holder before republishing material unless a licence
        or applicable law already allows it.
      </p>
      <h2>Accounts and invitations</h2>
      <p>
        Use an email address you control. Keep passwords, codes and invitation links private. Sign
        out on shared devices and report unexpected activity to your application administrator.
        Access to one application does not grant permission to manage another.
      </p>
      <h2>Public link pages</h2>
      <p>
        Publish only content you have permission to share. Do not impersonate others, send spam or
        link to deceptive or harmful destinations. Users choose their own links. Check the displayed
        domain before following one. Use Report page to flag abuse for review. Administrators may
        hide pages. You can change your username in Profile. After first publication, old addresses
        redirect to your current page and stay reserved. You can use up to ten distinct addresses
        and switch back to any of them.
      </p>
      <h2>Deleting your account</h2>
      <p>
        To close a user account, open <Link href='/auth/account'>My account</Link> in the portfolio
        or the relevant app, then select <strong>Security → Delete account</strong>. Save anything
        you need first. Deletion is permanent and ends access on every device. A new registration
        cannot recover your previous account. Invite-only apps may require a new invitation.
      </p>
      <p>
        Deleting your portfolio account also ends your newsletter subscription and disables your
        saved short links and online QR codes. Replace links and printed codes you rely on before
        deleting your account. Separate app accounts and direct QR codes are unaffected. The{' '}
        <Link href='/privacy-policy#account-deletion'>Privacy Policy</Link> explains what data we
        keep and how to request help.
      </p>
      <h2>Working with other people’s data</h2>
      <p>
        Only access records and send messages you are authorised to manage. Do not send spam, bypass
        access controls, disrupt the service or submit unlawful material. Obtain permission before
        entering someone else’s personal information.
      </p>
      <h2>Publishing and artwork</h2>
      <p>
        You retain your rights to your submissions and allow the site to store, review and display
        them as needed to provide the service. Check facts, links and image rights before
        publishing.
      </p>
      <h2>Demo and availability</h2>
      <p>
        The demo uses sample content. Changes disappear when you reload the page. Keep independent
        copies of important work. Maintenance and service interruptions can affect availability.
      </p>
      <h2>Questions and access</h2>
      <p>
        Access may be restricted to protect users or prevent abuse. For help closing an owner or
        admin account, contact the site owner. Use the{' '}
        <Link href='/#contact'>portfolio contact</Link> for questions about these terms.
      </p>
    </LegalPage>
  );
}
