'use client';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import { LoadingRing } from '@/components/loading-ring';

const loadDialog = () => import('./contact-dialog');
function warmDialog() {
  // A speculative fetch may fail offline. The explicit click handles retries.
  void loadDialog().catch(() => {});
}

export function Contact() {
  const trigger = useRef<HTMLButtonElement>(null);
  const [Dialog, setDialog] = useState<typeof import('./contact-dialog').ContactDialog>();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  async function show() {
    setFailed(false);
    setOpen(true);
    if (Dialog) return;
    try {
      const { ContactDialog } = await loadDialog();
      setDialog(() => ContactDialog);
    } catch {
      setOpen(false);
      setFailed(true);
    }
  }
  return (
    <>
      <Button
        ref={trigger}
        variant='outline'
        size='sm'
        className='mt-2 w-fit'
        aria-haspopup='dialog'
        aria-expanded={open && !!Dialog}
        aria-busy={open && !Dialog}
        onFocus={warmDialog}
        onPointerEnter={warmDialog}
        onClick={show}
      >
        {open && !Dialog ? <LoadingRing /> : <Icons.send />} Send a message
      </Button>
      {failed && <p role='alert'>Could not load the contact form. Please try again.</p>}
      {/* Keep the editor mounted once opened so closing it preserves the draft. */}
      {Dialog && <Dialog open={open} onOpenChange={setOpen} trigger={trigger} />}
    </>
  );
}
