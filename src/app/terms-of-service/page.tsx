import Link from 'next/link';
import { LegalPage } from '../legal';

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
        publishing. Use bundled illustrations for sensitive drafts. Optional AI generation sends
        draft text to an external provider and can incur API charges.
      </p>
      <h2>Demo and availability</h2>
      <p>
        The demo uses sample content. Changes disappear when you reload the page. Keep independent
        copies of important work. Maintenance and service interruptions can affect availability.
      </p>
      <h2>Questions and account closure</h2>
      <p>
        Access may be restricted to protect users or prevent abuse. Contact your application
        administrator about account closure or use the{' '}
        <Link href='/#contact'>portfolio contact</Link> for questions about these terms.
      </p>
    </LegalPage>
  );
}
