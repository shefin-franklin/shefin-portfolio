'use client';
import { roles } from '../../../server/src/workflow';
import { z } from 'zod';
import { useAppForm } from '@/lib/form';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { LoadingButton } from '@/components/ui/loading-button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet';
import { ROLE_OPTIONS } from '@/features/users/components/users-table/options';
import type { Member } from './actions';

const statuses = ['Active', 'Inactive'].map((value) => ({ value, label: value }));

const teamOptions = roles.map((value) => ({ value, label: value }));
type Props = {
  portfolio: boolean;
  member?: Member;
  open: boolean;
  afterClose: () => void;
  close: () => void;
  saving: boolean;
  error: Error | null;
  emailDisabled: boolean;
  submit: (fields: Record<string, string>) => void;
};

export function AccountSheet({
  portfolio,
  open,
  afterClose,
  member,
  close,
  saving,
  error,
  emailDisabled,
  submit
}: Props) {
  const [first, ...rest] = (member?.name ?? '').split(' ');
  const form = useAppForm({
    defaultValues: {
      firstName: member?.firstName ?? first,
      lastName: member?.lastName ?? rest.join(' '),
      email: member?.email ?? '',
      access: String(member?.requestedAccess ?? member?.access ?? 'Member'),
      role: member?.role ?? '',
      status: 'Active'
    },
    validators: {
      onSubmit: z
        .object({
          firstName: z.string().trim().min(1, 'Enter a first name.'),
          lastName: z
            .string()
            .trim()
            .min(member ? 0 : 1, 'Enter a last name.'),
          email: z.email('Enter a valid email.').max(254),
          access: z.string(),
          role: z.string().min(portfolio || (member && !member.role) ? 0 : 1, 'Select a role.'),
          status: z.string()
        })
        .refine(
          (v) => {
            const length = (v.firstName + ' ' + v.lastName).trim().length;
            return length >= 2 && length <= 50;
          },
          { path: ['firstName'], message: 'Use 2–50 characters for the full name.' }
        )
    },
    onSubmit: ({ value }) => {
      const firstName = value.firstName.trim(),
        lastName = value.lastName.trim();
      submit({
        name: (firstName + ' ' + lastName).trim(),
        firstName,
        lastName,
        email: value.email,
        ...(portfolio ? { access: value.access } : value.role ? { role: value.role } : {}),
        ...(!member && { status: value.status })
      });
    }
  });
  return (
    <Sheet
      open={open}
      onOpenChangeComplete={(next) => {
        if (!next) afterClose();
      }}
      onOpenChange={(open) => {
        if (!open && !saving) close();
      }}
    >
      <SheetContent className='data-[side=right]:w-full' showCloseButton={!saving}>
        <SheetHeader>
          <SheetTitle>{member ? 'Edit User' : 'New User'}</SheetTitle>
          <SheetDescription>
            {member
              ? 'Update the user details below.'
              : 'Fill in the details to create a new user.'}
          </SheetDescription>
        </SheetHeader>
        <div className='min-h-0 flex-1 overflow-auto'>
          <form
            id='account-profile'
            className='p-4'
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void form.handleSubmit();
            }}
          >
            <FieldGroup>
              <div className='grid grid-cols-2 gap-4'>
                <form.AppField name='firstName'>
                  {(field) => (
                    <field.TextField
                      label='First Name'
                      required
                      placeholder='John'
                      autoComplete='given-name'
                      maxLength={50}
                    />
                  )}
                </form.AppField>
                <form.AppField name='lastName'>
                  {(field) => (
                    <field.TextField
                      label='Last Name'
                      required={!member}
                      placeholder='Doe'
                      autoComplete='family-name'
                      maxLength={50}
                    />
                  )}
                </form.AppField>
              </div>
              <form.AppField name='email'>
                {(field) => (
                  <field.TextField
                    label='Email'
                    required
                    type='email'
                    placeholder='john@example.com'
                    autoComplete='email'
                    readOnly={emailDisabled}
                    description={
                      member
                        ? emailDisabled
                          ? 'Restore access and configure email to change this address.'
                          : 'Changing the email sends a verification link.'
                        : undefined
                    }
                  />
                )}
              </form.AppField>
              {portfolio ? (
                <form.AppField name='access'>
                  {(field) => (
                    <field.SelectField
                      label='Portfolio role'
                      options={teamOptions}
                      description='Member removes team access immediately. The owner appoints the first lead and manager. Other grants need both approvals.'
                    />
                  )}
                </form.AppField>
              ) : (
                <form.AppField name='role'>
                  {(field) => (
                    <field.SelectField
                      label='Role'
                      required={!member || !!member.role}
                      options={ROLE_OPTIONS}
                      placeholder='Select role'
                    />
                  )}
                </form.AppField>
              )}
              {!member && (
                <form.AppField name='status'>
                  {(field) => (
                    <field.SelectField
                      label='Status'
                      required
                      options={statuses}
                      placeholder='Select status'
                      description={
                        field.state.value === 'Inactive'
                          ? 'Suspended until restored. No invitation will be sent.'
                          : 'We’ll email a one-time password setup link.'
                      }
                    />
                  )}
                </form.AppField>
              )}
            </FieldGroup>
          </form>
        </div>
        <SheetFooter>
          {error && (
            <p role='alert' className='text-destructive'>
              {error.message}
            </p>
          )}
          <Button type='button' variant='outline' disabled={saving} onClick={close}>
            Cancel
          </Button>
          <LoadingButton loading={saving} type='submit' form='account-profile'>
            {member ? 'Update User' : 'Create User'}
          </LoadingButton>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
