'use client';
import { useSelector } from '@tanstack/react-form';
import { useEffect } from 'react';
import { Switch } from '@/components/ui/switch';
import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import { Icons } from '@/components/icons';
import { buttonVariants } from '@/components/ui/button';
import { LoadingButton } from '@/components/ui/loading-button';
import { Card, CardHeader, CardContent, CardTitle, CardFooter } from '@/components/ui/card';
import { FieldGroup } from '@/components/ui/field';
import { useAppForm } from '@/lib/form';
import { cn } from '@/lib/utils';
import { usePortfolio, useUnsavedChanges } from '@/features/portfolio/admin/use-portfolio';
import { portfolioSchema, type Portfolio } from '../../../server/src/portfolio-schema';

const schema = portfolioSchema.omit({
  maintenance: true,
  revision: true,
  projects: true,
  blog: true
});
export function PortfolioEditor({ initial }: { initial: Portfolio }) {
  const { site, mutation, setSite } = usePortfolio(initial);
  const form = useAppForm({
    defaultValues: schema.parse(initial),
    validators: { onSubmit: schema },
    onSubmit: ({ value }) => {
      const supersede = site.conflicts?.profile;
      if (
        supersede &&
        !window.confirm('Replace the pending profile submission and save immediately?')
      )
        return;
      mutation.mutate(
        { ...site, ...value, supersede },
        { onSuccess: (result) => form.reset(schema.parse(result)) }
      );
    }
  });
  const dirty = useSelector(form.store, (state) => state.isDirty);
  useUnsavedChanges(dirty);
  // Keep the original revision attached to unsaved edits so a remote change
  // cannot silently overwrite either administrator's work.
  const saving = mutation.isPending;
  const newer = initial.revision > site.revision;
  const conflict =
    newer && dirty && JSON.stringify(schema.parse(site)) !== JSON.stringify(schema.parse(initial));
  const maintenanceActive = newer ? initial.maintenance : site.maintenance;
  useEffect(() => {
    if (newer && !saving && !conflict) {
      setSite(initial);
      if (!dirty) form.reset(schema.parse(initial));
    }
  }, [initial, newer, conflict, form, dirty, saving, setSite]);
  const toggling = mutation.variables && !('blog' in mutation.variables);

  return (
    <PageContainer
      pageTitle='Edit portfolio'
      pageDescription='Manage your profile, education and contact details.'
      pageHeaderAction={
        <Link target='_blank' href='/' className={cn(buttonVariants({ variant: 'outline' }))}>
          View site <Icons.externalLink />
        </Link>
      }
    >
      <div className='mb-5 flex flex-wrap gap-2'>
        <Link href='/admin/projects' className={cn(buttonVariants({ variant: 'outline' }))}>
          <Icons.code />
          Projects ({site.projects.length})
        </Link>
        <Link href='/admin/blog' className={cn(buttonVariants({ variant: 'outline' }))}>
          <Icons.post />
          Blog ({site.blog.length})
        </Link>
      </div>
      <LivePortfolio revision={Math.max(site.revision, initial.revision)} />
      {conflict && (
        <div role='alert' className='mb-4 rounded-lg border p-4 text-sm'>
          The profile changed in another tab. Copy your edits before loading the latest version.
          <button
            type='button'
            className='ml-2 underline'
            onClick={() => {
              if (window.confirm('Discard your unsaved edits and load the latest profile?')) {
                setSite(initial);
                form.reset(schema.parse(initial));
              }
            }}
          >
            Load latest profile
          </button>
        </div>
      )}
      <Card className='mb-5'>
        <CardContent className='flex items-center justify-between gap-5'>
          <div className='space-y-1'>
            <div className='flex flex-wrap items-center gap-3'>
              <label htmlFor='maintenance' className='font-semibold'>
                Maintenance mode
              </label>
              <span role='status' className='bg-muted rounded-full px-2 py-1 text-xs'>
                {saving && toggling
                  ? 'Updating…'
                  : maintenanceActive
                    ? 'Maintenance active'
                    : 'Site live'}
              </span>
            </div>
            <p id='maintenance-hint' className='text-muted-foreground text-sm'>
              {maintenanceActive
                ? 'Visitors see a maintenance notice. Switch off to reopen their pages automatically.'
                : 'Replace the homepage, blog and projects with a maintenance notice. Admin access stays available.'}
            </p>
            {toggling && mutation.error && (
              <p role='alert' className='text-destructive text-sm'>
                {mutation.error.message}
              </p>
            )}
          </div>
          <Switch
            id='maintenance'
            aria-describedby='maintenance-hint'
            checked={maintenanceActive}
            disabled={saving || conflict}
            onCheckedChange={(maintenance) => {
              if (maintenance && !window.confirm('Enable maintenance mode for all visitors now?'))
                return;
              mutation.mutate({ maintenance, revision: site.revision });
            }}
          />
        </CardContent>
      </Card>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void form.handleSubmit();
        }}
      >
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <fieldset disabled={mutation.isPending}>
              <FieldGroup>
                <form.AppField name='name'>
                  {(field) => <field.TextField required label='Name' maxLength={160} />}
                </form.AppField>
                <form.AppField name='bio'>
                  {(field) => (
                    <field.TextareaField required label='Introduction' maxLength={1000} showCount />
                  )}
                </form.AppField>
                <div className='grid gap-5 md:grid-cols-2'>
                  <form.AppField name='college'>
                    {(field) => <field.TextField required label='College' />}
                  </form.AppField>
                  <form.AppField name='degree'>
                    {(field) => <field.TextField required label='Degree and year' />}
                  </form.AppField>
                  <form.AppField name='contact'>
                    {(field) => <field.TextField required label='Contact link text' />}
                  </form.AppField>
                  <form.AppField name='contactUrl'>
                    {(field) => <field.TextField required label='Contact URL or mailto address' />}
                  </form.AppField>
                </div>
                <form.AppField name='github'>
                  {(field) => <field.TextField required label='GitHub URL' type='url' />}
                </form.AppField>
              </FieldGroup>
            </fieldset>
          </CardContent>
          <CardFooter className='flex-wrap justify-between gap-2'>
            <span role='status'>
              {(!toggling && mutation.error?.message) ||
                (dirty
                  ? 'Unsaved changes'
                  : mutation.isSuccess && !toggling
                    ? 'Profile saved.'
                    : '')}
            </span>
            <LoadingButton type='submit' disabled={!dirty || conflict} loading={mutation.isPending}>
              Save profile
            </LoadingButton>
          </CardFooter>
        </Card>
      </form>
    </PageContainer>
  );
}
