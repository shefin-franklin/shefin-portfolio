'use client';
import { useSelector } from '@tanstack/react-form';
import { requestMessage } from '@/lib/http';
import { thumbnail } from '@/lib/thumbnail';

import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { useAppForm } from '@/lib/form';
import { defaultProfile, profileSchema, saveSettings } from '../utils/settings-data';
import { SettingsFormActions } from './settings-form-actions';
import { SettingsSection } from './settings-section';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || '?'
  );
}

export function ProfileSettings({ initial }: { initial: typeof defaultProfile }) {
  const [preparing, setPreparing] = useState(false);
  const form = useAppForm({
    defaultValues: initial,
    validators: { onSubmit: profileSchema },
    onSubmit: async ({ value, formApi }) => {
      try {
        const saved = await saveSettings('profile', profileSchema.parse(value));
        formApi.reset(saved);
        toast.success('Profile updated');
      } catch (error) {
        toast.error(requestMessage(error, 'Unable to save settings'));
      }
    }
  });
  const saving = useSelector(form.store, (state) => state.isSubmitting);
  const blocked = saving || preparing;

  return (
    <SettingsSection
      title='Profile'
      description='These settings apply to this dashboard. Manage your public link page separately in My account.'
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!blocked) void form.handleSubmit();
        }}
      >
        <fieldset disabled={blocked} className='min-w-0 space-y-6'>
          <form.Subscribe selector={(state) => state.values}>
            {({ name, photo }) => (
              <AvatarPicker
                name={name}
                preview={photo}
                setPreview={(next) => form.setFieldValue('photo', next)}
                setPreparing={setPreparing}
              />
            )}
          </form.Subscribe>
          {preparing && <p role='status'>Preparing photo…</p>}
          <FieldGroup>
            <form.AppField
              name='name'
              children={(field) => <field.TextField label='Name' required autoComplete='name' />}
            />
            <form.AppField
              name='username'
              children={(field) => (
                <field.TextField
                  label='Username'
                  required
                  autoComplete='username'
                  description='Use 3–24 lowercase letters, numbers or underscores. This does not reserve a public username.'
                />
              )}
            />
            <form.AppField
              name='email'
              children={(field) => (
                <field.TextField
                  label='Email'
                  type='email'
                  required
                  autoComplete='email'
                  disabled
                  description='Your sign-in email.'
                />
              )}
            />
            <form.AppField
              name='bio'
              children={(field) => (
                <field.TextareaField
                  label='Bio'
                  maxLength={160}
                  showCount
                  placeholder='Tell people a little about yourself'
                />
              )}
            />
            <form.AppField
              name='website'
              children={(field) => (
                <field.TextField
                  label='Website'
                  type='url'
                  autoComplete='url'
                  placeholder='https://'
                />
              )}
            />
            <form.AppForm>
              <SettingsFormActions label='Update profile' />
            </form.AppForm>
          </FieldGroup>
        </fieldset>
      </form>
    </SettingsSection>
  );
}

function AvatarPicker({
  name,
  preview,
  setPreview,
  setPreparing
}: {
  name: string;
  preview?: string;
  setPreparing: (active: boolean) => void;
  setPreview: (s: string | undefined) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className='flex items-center gap-4'>
      <Avatar className='size-16'>
        {preview && <AvatarImage src={preview} alt='' />}
        <AvatarFallback className='text-lg'>{initials(name)}</AvatarFallback>
      </Avatar>
      <div className='flex flex-col gap-2'>
        <div className='flex flex-wrap gap-2'>
          <Button type='button' variant='outline' size='sm' onClick={() => input.current?.click()}>
            <Icons.upload />
            Upload photo
          </Button>
          {preview && (
            <Button type='button' variant='ghost' size='sm' onClick={() => setPreview(undefined)}>
              Remove
            </Button>
          )}
        </div>
        <p className='text-muted-foreground text-xs'>
          PNG, JPEG or WebP, up to 2 MB. Save your profile to apply.
        </p>
      </div>
      <input
        ref={input}
        type='file'
        accept='image/png,image/jpeg,image/webp'
        className='sr-only'
        tabIndex={-1}
        aria-label='Choose image file'
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          if (file.size > MAX_AVATAR_BYTES) {
            toast.error('That image is over 2 MB.');
            return;
          }
          if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
            toast.error('Choose a PNG, JPEG or WebP image.');
            return;
          }
          setPreparing(true);
          try {
            setPreview(await thumbnail(file, 192));
          } catch {
            toast.error('Cannot read this image.');
          } finally {
            setPreparing(false);
          }
        }}
      />
    </div>
  );
}
