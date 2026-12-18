'use client';
import { fetchResponse } from '@/lib/http';
import { usePathname } from 'next/navigation';
import { useRef, useState, type SubmitEvent } from 'react';
import {
  IconApps,
  IconCheck,
  IconSelector,
  IconPlus,
  IconPencil,
  IconWorld
} from '@tabler/icons-react';
import type { Application } from '@/lib/applications';
import { useSidebar } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogHeader,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogFooter
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';

export function ApplicationSwitcher({
  apps,
  current
}: {
  apps: Application[];
  current: Application;
}) {
  const { isMobile, state } = useSidebar();
  const path = usePathname();
  const rail = !isMobile && state === 'collapsed';
  const [mode, setMode] = useState<'create' | 'rename' | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const selection = useRef<HTMLInputElement>(null);
  const portfolio = current.id === 'portfolio';
  const Mark = portfolio ? IconWorld : IconApps;
  function select(id: string) {
    // A document navigation resets the query cache and all dashboard stores together.
    const input = selection.current;
    if (!input) return;
    input.value = id;
    input.form?.requestSubmit();
  }
  function open(action: 'create' | 'rename') {
    setError('');
    setMode(action);
  }
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get('name')).trim();
    if (!name) {
      setError('Enter a name.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetchResponse(
        '/api/admin/applications' + (mode === 'rename' ? '/' + current.id : ''),
        {
          method: mode === 'rename' ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name })
        }
      );
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || 'Unable to save application.');
        return;
      }
      if (typeof result?.id !== 'string' || !result.id) throw Error();
      setMode(null);
      if (mode === 'rename') window.location.reload();
      else select(result.id);
    } catch {
      setError('Unable to save application. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <form method='post' action='/admin/switch' hidden>
        <input name='path' type='hidden' value={path} />
        <input ref={selection} name='application' type='hidden' />
      </form>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={'Switch application, current application ' + current.name}
          title={current.name}
          className='hover:bg-sidebar-accent data-popup-open:bg-sidebar-accent focus-visible:ring-sidebar-ring flex h-14 w-full min-w-0 items-center gap-3 rounded-xl px-2 text-left outline-none focus-visible:ring-2 group-data-[collapsible=icon]:px-0'
        >
          <span className='bg-sidebar-primary text-sidebar-primary-foreground grid size-10 shrink-0 place-items-center rounded-xl group-data-[collapsible=icon]:size-8'>
            <Mark className='size-5' />
          </span>
          {!rail && (
            <>
              <span className='min-w-0 flex-1'>
                <span className='block truncate text-sm font-semibold'>{current.name}</span>
                <span className='text-muted-foreground block text-xs'>Admin dashboard</span>
              </span>
              <IconSelector className='text-muted-foreground size-4 shrink-0' />
            </>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side={rail ? 'right' : 'bottom'}
          align='start'
          className='w-60 max-w-[90vw]'
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel>Applications</DropdownMenuLabel>
            {apps.map((app) => (
              <DropdownMenuItem
                key={app.id}
                onClick={() => {
                  if (app.id !== current.id) select(app.id);
                }}
              >
                {app.id === 'portfolio' ? <IconWorld /> : <IconApps />}
                <span className='truncate'>{app.name}</span>
                {app.id === current.id && <IconCheck className='ml-auto' />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          {!portfolio && (
            <DropdownMenuItem onClick={() => open('rename')}>
              <IconPencil />
              Rename application
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => open('create')}>
            <IconPlus />
            Create application
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog
        open={mode !== null}
        onOpenChange={(value) => {
          if (!value && !busy) setMode(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {mode === 'rename' ? 'Rename application' : 'Create application'}
            </DialogTitle>
            <DialogDescription>
              {mode === 'rename'
                ? 'Your users and records will stay with this application.'
                : 'Start with a separate user directory, products and workspace.'}
            </DialogDescription>
          </DialogHeader>
          <form className='grid gap-4' onSubmit={submit}>
            <label htmlFor='application-name' className='grid gap-2'>
              Application name
              <Input
                key={mode}
                id='application-name'
                name='name'
                required
                maxLength={60}
                defaultValue={mode === 'rename' ? current.name : ''}
                placeholder='My new app'
                disabled={busy}
              />
            </label>
            {error && (
              <p role='alert' className='text-destructive'>
                {error}
              </p>
            )}
            <DialogFooter>
              <Button type='button' variant='outline' disabled={busy} onClick={() => setMode(null)}>
                Cancel
              </Button>
              <Button type='submit' disabled={busy}>
                {busy ? 'Saving…' : mode === 'rename' ? 'Save changes' : 'Create application'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
