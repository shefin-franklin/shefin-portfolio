'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAppForm } from '@/lib/form-advanced';
import { fetchResponse, responseError, requestMessage } from '@/lib/http';
import { reasons, type PublishedBio } from '#shared/bio';
import s from './bio.module.css';

export default function Report({ page }: { page: PublishedBio }) {
  const [feedback, setFeedback] = useState('');
  const [sent, setSent] = useState(false);
  const form = useAppForm({
    defaultValues: { reason: String(reasons[0]) },
    onSubmit: async ({ value }) => {
      try {
        const res = await fetchResponse('/api/bio/page/' + page.handle + '/report', {
          method: 'POST',
          credentials: 'omit',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...value, revision: page.revision })
        });
        if (!res.ok) throw await responseError(res);
        setSent(true);
        setFeedback('Thank you. Your report was sent for review.');
      } catch (error) {
        setFeedback(requestMessage(error, 'Unable to send the report.'));
      }
    }
  });
  return (
    <form
      className={s.stack}
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      {!sent && (
        <>
          <form.AppField name='reason'>
            {(field) => (
              <field.SelectField
                label='Reason for reporting'
                options={reasons.map((value) => ({ value, label: value }))}
              />
            )}
          </form.AppField>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(busy) => (
              <Button type='submit' disabled={busy}>
                Send report
              </Button>
            )}
          </form.Subscribe>
        </>
      )}
      <p role='status'>{feedback}</p>
    </form>
  );
}
