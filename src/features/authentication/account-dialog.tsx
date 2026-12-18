'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { AccountSheet } from './account-sheet';
import { useMutation } from '@tanstack/react-query';
import { useAppForm } from '@/lib/form';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '@/components/ui/dialog';
import { FieldGroup } from '@/components/ui/field';
import { labels, perform, type Intent, type AccountList } from './actions';
import type { Application } from '@/lib/applications';
import { z } from 'zod';

export function AccountDialog({
  current,
  canAssignRoles,
  intent,
  close,
  done,
  delivery,
  inviteOnly
}: {
  current: Application;
  intent: Intent;
  close: () => void;
  done: (message: string) => void;
} & Pick<AccountList, 'delivery' | 'inviteOnly' | 'canAssignRoles'>) {
  const { member, action } = intent;
  const profile = action === 'create' || action === 'edit';
  const sending = action === 'message' || action === 'warning';
  const hints = {
    verify:
      'Confirm that you verified this person independently. This signs them out. Invitations still require password setup and admin access requires email confirmation.',
    warning:
      'Describe what happened and what the recipient should do. Never ask for a password or access code.',
    message: 'Send a plain-text message to this account using the configured Mailtrap sender.',
    reset: 'Email a single-use link valid for 15 minutes. Setting a password ends all sessions.',
    resend: 'The new link replaces the previous one and expires in 24 hours.',
    cancel: 'The pending verification link will stop working. The current address stays active.',
    revoke: 'End all sessions and invalidate pending setup and password reset links.',
    suspend: 'Block login and end all sessions. Pending setup and reset links will expire.',
    restore:
      'Allow sign-in again. For pending accounts, resend the setup link after restoring access.',
    delete:
      'This permanently removes the login and its sessions. Type the current email to confirm. The separate Users directory stays unchanged.',
    registration: inviteOnly
      ? 'Anyone with the sign-up link can register after email verification.'
      : 'Only owners and admins can create new logins. Existing users can still sign in and recover passwords.'
  };
  const [closing, setClosing] = useState<string>();
  const resultMessage = (emailed: boolean) =>
    emailed
      ? delivery === 'sandbox'
        ? 'Email submitted to the Mailtrap sandbox.'
        : 'Email accepted by Mailtrap.'
      : action === 'create'
        ? 'Inactive account created. Restore access and resend setup when ready.'
        : action === 'delete'
          ? 'Account deleted.'
          : action === 'registration'
            ? 'Registration updated.'
            : 'Account updated.';
  const mutation = useMutation({
    mutationFn: perform,
    onSuccess: (emailed) => {
      if (profile) setClosing(resultMessage(emailed));
      else done(resultMessage(emailed));
    }
  });
  const form = useAppForm({
    defaultValues: {
      subject: action === 'warning' ? 'Action required' : '',
      message: '',
      confirm: ''
    },
    validators: {
      onSubmit: z.object({
        subject: sending ? z.string().trim().min(1).max(140) : z.string(),
        message: sending ? z.string().trim().min(1).max(5000) : z.string(),
        confirm: z
          .string()
          .refine(
            (v) => action !== 'delete' || v.trim().toLowerCase() === member?.email,
            'Enter the exact account email.'
          )
      })
    },
    onSubmit: ({ value }) => {
      const fields: Record<string, string | boolean> = {};
      if (sending) {
        fields.subject = value.subject;
        fields.message = value.message;
      }
      if (action === 'registration') fields.inviteOnly = !inviteOnly;
      mutation.mutate({ ...intent, fields, appId: current.id });
    }
  });
  if (profile)
    return (
      <AccountSheet
        canAssignRoles={canAssignRoles}
        member={member}
        open={closing === undefined}
        close={() => setClosing('')}
        afterClose={() => (closing ? done(closing) : close())}
        saving={mutation.isPending}
        error={mutation.error}
        emailDisabled={!!member?.suspended || delivery === 'off'}
        submit={(fields) => {
          toast.promise(mutation.mutateAsync({ ...intent, fields, appId: current.id }), {
            loading: member ? 'Updating user…' : 'Creating user…',
            success: (emailed) => ({
              message: member ? 'User updated' : 'User created',
              description: resultMessage(emailed)
            }),
            error: (error: Error) => error.message
          });
        }}
      />
    );
  const destructive = action === 'delete' || action === 'suspend';
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) close();
      }}
    >
      <DialogContent
        className='max-h-[90dvh] overflow-y-auto sm:max-w-md'
        showCloseButton={!mutation.isPending}
      >
        <DialogHeader>
          <DialogTitle>{labels[action]}</DialogTitle>
          <DialogDescription className='wrap-anywhere'>
            <strong>{current.name}</strong>
            {member &&
              ' · ' + (action === 'resend' ? (member.pendingEmail ?? member.email) : member.email)}
          </DialogDescription>
        </DialogHeader>
        <form
          className='grid gap-5'
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void form.handleSubmit();
          }}
        >
          <p className='text-muted-foreground text-sm'>{hints[action]}</p>
          {sending && (
            <FieldGroup className='gap-4'>
              <form.AppField name='subject'>
                {(field) => <field.TextField label='Subject' required maxLength={140} />}
              </form.AppField>
              <form.AppField name='message'>
                {(field) => (
                  <field.TextareaField
                    label='Message'
                    className='min-h-36'
                    required
                    maxLength={5000}
                    showCount
                  />
                )}
              </form.AppField>
            </FieldGroup>
          )}
          {action === 'delete' && (
            <form.AppField name='confirm'>
              {(field) => <field.TextField label='Confirm email' required autoComplete='off' />}
            </form.AppField>
          )}
          {mutation.error && (
            <p role='alert' className='text-destructive'>
              {mutation.error.message}
            </p>
          )}
          <DialogFooter>
            <Button type='button' variant='outline' disabled={mutation.isPending} onClick={close}>
              Cancel
            </Button>
            <Button
              type='submit'
              variant={destructive ? 'destructive' : 'default'}
              disabled={mutation.isPending}
            >
              {mutation.isPending
                ? 'Please wait…'
                : action === 'registration'
                  ? inviteOnly
                    ? 'Allow sign-ups'
                    : 'Require invitation'
                  : labels[action]}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
