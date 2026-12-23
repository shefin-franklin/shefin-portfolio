'use client';
import { thumbnail } from '@/lib/thumbnail';

import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { useAppForm } from '@/lib/form';
import {
  TAKEN_USERNAMES,
  defaultProfile,
  profileSchema,
  saveSettings
} from '../utils/settings-data';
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
  const [photo, setPhoto] = useState(initial.photo);
  const form = useAppForm({
    defaultValues: initial,
    validators: { onSubmit: profileSchema },
    onSubmit: async ({ value, formApi }) => {
      const saved = await saveSettings('profile', { ...value, photo }).catch(() => null);
      if (!saved) {
        toast.error('Unable to save settings');
        return;
      }
      setPhoto(saved.photo);
      formApi.reset(saved);
      toast.success('Profile updated');
    }
  });

  return (
    <SettingsSection title='Profile' description='This is how others will see you on the site.'>
      <form.Subscribe selector={(state) => state.values.name}>
        {(name) => <AvatarPicker name={name} preview={photo} setPreview={setPhoto} />}
      </form.Subscribe>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          form.handleSubmit();
        }}
      >
        <FieldGroup>
          <form.AppField
            name='name'
            children={(field) => <field.TextField label='Name' required autoComplete='name' />}
          />
          <form.AppField
            name='username'
            validators={{
              onChangeAsyncDebounceMs: 400,
              onChangeAsync: async ({ value }) => {
                await new Promise((resolve) => setTimeout(resolve, 300));
                return TAKEN_USERNAMES.includes(value.trim().toLowerCase())
                  ? { message: 'That username is taken.' }
                  : undefined;
              }
            }}
            children={(field) => (
              <field.TextField
                label='Username'
                required
                autoComplete='username'
                description={`Your public handle. Try “${TAKEN_USERNAMES[0]}” to see a taken name.`}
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
      </form>
    </SettingsSection>
  );
}

function AvatarPicker({
  name,
  preview,
  setPreview
}: {
  name: string;
  preview?: string;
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
          PNG or JPG, up to 2 MB. Save your profile to apply.
        </p>
      </div>
      <input
        ref={input}
        type='file'
        accept='image/png,image/jpeg'
        className='sr-only'
        tabIndex={-1}
        aria-label='Upload photo'
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          if (file.size > MAX_AVATAR_BYTES) {
            toast.error('That image is over 2 MB.');
            return;
          }
          try {
            setPreview(await thumbnail(file, 192));
          } catch {
            toast.error('Cannot read this image.');
          }
        }}
      />
    </div>
  );
}
