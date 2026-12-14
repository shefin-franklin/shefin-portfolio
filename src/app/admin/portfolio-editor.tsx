'use client';
import { useSelector } from '@tanstack/react-form';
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

const schema = portfolioSchema.omit({ revision: true, projects: true, blog: true });
export function PortfolioEditor({ initial }: { initial: Portfolio }) {
  const { site, mutation } = usePortfolio(initial);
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
              {mutation.error?.message ||
                (dirty ? 'Unsaved changes' : mutation.isSuccess ? 'Profile saved.' : '')}
            </span>
            <LoadingButton type='submit' disabled={!dirty} loading={mutation.isPending}>
              Save profile
            </LoadingButton>
          </CardFooter>
        </Card>
      </form>
    </PageContainer>
  );
}
