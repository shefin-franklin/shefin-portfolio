'use client';
import { useSelector } from '@tanstack/react-form';
import { useEffect } from 'react';
import { Switch } from '@/components/ui/switch';
import { SupportSettings } from './support-settings';
import { ChristmasSettings } from './christmas-settings';
import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import { Icons } from '@/components/icons';
import { Button, buttonVariants } from '@/components/ui/button';
import { LoadingButton } from '@/components/ui/loading-button';
import { Card, CardHeader, CardContent, CardTitle, CardFooter } from '@/components/ui/card';
import { FieldGroup } from '@/components/ui/field';
import { useAppForm } from '@/lib/form';
import { cn } from '@/lib/utils';
import { usePortfolio, useUnsavedChanges } from './use-portfolio';
import {
  maxSocialLinks,
  portfolioSchema,
  profileLinks,
  type Portfolio
} from '#shared/portfolio-schema';

const schema = portfolioSchema
  .omit({
    maintenance: true,
    christmas: true,
    support: true,
    revision: true,
    projects: true,
    blog: true
  })
  .required({ linkedin: true, socialLinks: true });
export function PortfolioEditor({ initial, model }: { initial: Portfolio; model?: string | null }) {
  const { site, mutation, setSite } = usePortfolio(initial);
  const form = useAppForm({
    defaultValues: schema.parse(initial),
    validators: { onSubmit: schema },
    onSubmit: ({ value }) => {
      if (mutation.isPending || conflict) return;
      const supersede = site.conflicts?.profile;
      if (
        supersede &&
        !window.confirm('Replace the earlier profile submission and save immediately?')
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
  const current = newer ? initial : site;
  const maintenanceActive = current.maintenance;
  useEffect(() => {
    if (newer && !saving && !conflict) {
      setSite(initial);
      if (!dirty) form.reset(schema.parse(initial));
    }
  }, [initial, newer, conflict, form, dirty, saving, setSite]);
  const toggling = mutation.variables && !('blog' in mutation.variables);
  const updatingSupport = toggling && 'support' in mutation.variables;
  const updatingMaintenance = toggling && 'maintenance' in mutation.variables;
  const updatingChristmas = toggling && 'christmas' in mutation.variables;

  return (
    <PageContainer
      pageTitle='Edit portfolio'
      pageDescription='Manage your profile, education, social links and contact details.'
      pageHeaderAction={
        <Link target='_blank' href='/' className={cn(buttonVariants({ variant: 'outline' }))}>
          View site <Icons.externalLink />
        </Link>
      }
    >
      <div className='mb-5 flex flex-wrap gap-2'>
        <Link
          prefetch={false}
          href='/admin/projects'
          className={cn(buttonVariants({ variant: 'outline' }))}
        >
          <Icons.code />
          Projects ({site.projects.length})
        </Link>
        <Link
          prefetch={false}
          href='/admin/blog'
          className={cn(buttonVariants({ variant: 'outline' }))}
        >
          <Icons.post />
          Blog ({site.blog.length})
        </Link>
      </div>
      {site.conflicts?.profile && (
        <p className='mb-4 text-sm text-muted-foreground'>
          Saving will replace an earlier profile submission.{' '}
          <Link prefetch={false} href='/admin/reviews' className='underline'>
            Compare unpublished changes
          </Link>
        </p>
      )}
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
                {saving && updatingMaintenance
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
            {updatingMaintenance && mutation.error && (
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
      <SupportSettings
        model={model}
        value={current.support}
        disabled={saving || conflict}
        saving={saving && !!updatingSupport}
        error={updatingSupport ? mutation.error?.message : undefined}
        onChange={(support) => mutation.mutate({ revision: current.revision, support })}
      />
      <ChristmasSettings
        value={current.christmas}
        saving={saving && !!updatingChristmas}
        disabled={saving || conflict}
        error={updatingChristmas ? mutation.error?.message : undefined}
        onChange={(christmas) => mutation.mutate({ revision: current.revision, christmas })}
      />
      {site.linkedin === undefined && (
        <p role='alert' className='mb-4 text-sm text-destructive'>
          Update the portfolio API to enable saving social links.
        </p>
      )}
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (site.linkedin === undefined) return;
          void form.handleSubmit().then(() => {
            requestAnimationFrame(() =>
              document.querySelector<HTMLElement>('form [aria-invalid=true]')?.focus()
            );
          });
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
                </div>
                <div className='space-y-1 border-t pt-5'>
                  <h3 className='font-semibold'>Contact</h3>
                  <p className='text-sm text-muted-foreground'>
                    The first link under Get in touch. Use a website or a mailto address.
                  </p>
                </div>
                <div className='grid gap-5 md:grid-cols-2'>
                  <form.AppField name='contact'>
                    {(field) => <field.TextField required label='Contact link text' />}
                  </form.AppField>
                  <form.AppField name='contactUrl'>
                    {(field) => <field.TextField required label='Contact URL or mailto address' />}
                  </form.AppField>
                </div>
                <div className='space-y-1 border-t pt-5'>
                  <h3 className='font-semibold'>Social links</h3>
                  <p className='text-sm text-muted-foreground'>
                    These profiles appear under Get in touch and in the footer. Clear a URL to hide
                    it. The contact link above is separate.
                  </p>
                </div>
                <div className='grid gap-5 md:grid-cols-2'>
                  <form.AppField name='github'>
                    {(field) => (
                      <field.TextField
                        label='GitHub URL'
                        type='url'
                        maxLength={2048}
                        placeholder='https://github.com/username'
                      />
                    )}
                  </form.AppField>
                  <form.AppField name='linkedin'>
                    {(field) => (
                      <field.TextField
                        label='LinkedIn URL'
                        type='url'
                        maxLength={2048}
                        placeholder='https://www.linkedin.com/in/your-name/'
                      />
                    )}
                  </form.AppField>
                </div>
                <form.Field name='socialLinks' mode='array'>
                  {(links) => (
                    <>
                      {links.state.value.map((_, index) => (
                        <div
                          key={index}
                          className='grid min-w-0 grid-cols-[1fr_auto] items-start gap-3 md:grid-cols-[1fr_2fr_auto]'
                        >
                          <form.AppField name={`socialLinks[${index}].label`}>
                            {(field) => (
                              <field.TextField
                                required
                                label='Profile label'
                                maxLength={40}
                                placeholder='e.g. Mastodon'
                              />
                            )}
                          </form.AppField>
                          <div className='col-span-2 min-w-0 md:col-span-1'>
                            <form.AppField name={`socialLinks[${index}].url`}>
                              {(field) => (
                                <field.TextField
                                  required
                                  type='url'
                                  label='Profile URL'
                                  maxLength={2048}
                                  placeholder='https://example.com/@username'
                                />
                              )}
                            </form.AppField>
                          </div>
                          <Button
                            type='button'
                            variant='outline'
                            size='icon'
                            className='col-start-2 row-start-1 mt-6 md:col-start-3'
                            aria-label={'Remove profile link ' + (index + 1)}
                            onClick={() => links.removeValue(index)}
                          >
                            <Icons.trash />
                          </Button>
                        </div>
                      ))}
                      <div className='flex flex-wrap items-center gap-3'>
                        <Button
                          type='button'
                          variant='outline'
                          size='sm'
                          disabled={links.state.value.length >= maxSocialLinks}
                          onClick={() => links.pushValue({ label: '', url: '' })}
                        >
                          <Icons.add /> Add profile link
                        </Button>
                        <span className='text-xs text-muted-foreground'>
                          {links.state.value.length} of {maxSocialLinks} additional profiles
                        </span>
                      </div>
                    </>
                  )}
                </form.Field>
                <form.Subscribe selector={(state) => state.values}>
                  {(values) => {
                    const result = schema.safeParse(values);
                    if (!result.success) return null;
                    const links = profileLinks(result.data);
                    if (!links.length) return null;
                    return (
                      <div className='flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-muted/50 px-4 py-3 text-sm'>
                        <span className='text-muted-foreground'>Preview links</span>
                        {links.map(({ url, label }) => (
                          <a
                            className='inline-flex min-w-0 items-center gap-1 font-medium wrap-anywhere hover:underline'
                            key={url}
                            href={url}
                            target='_blank'
                            rel='noopener noreferrer'
                          >
                            {label}
                            <Icons.externalLink className='size-3.5 shrink-0' />
                          </a>
                        ))}
                      </div>
                    );
                  }}
                </form.Subscribe>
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
            <div className='flex flex-wrap gap-2'>
              {dirty && !conflict && (
                <Button
                  type='button'
                  variant='outline'
                  disabled={saving}
                  onClick={() => {
                    if (window.confirm('Discard unsaved profile changes?')) {
                      form.reset(schema.parse(site));
                      mutation.reset();
                    }
                  }}
                >
                  Discard changes
                </Button>
              )}
              <LoadingButton
                type='submit'
                disabled={!dirty || conflict || site.linkedin === undefined}
                loading={mutation.isPending}
              >
                Save profile
              </LoadingButton>
            </div>
          </CardFooter>
        </Card>
      </form>
    </PageContainer>
  );
}
