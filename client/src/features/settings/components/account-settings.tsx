'use client';

import Link from 'next/link';
import { AuthForm } from '@/features/authentication/auth-form';
import { toast } from 'sonner';
import { FieldGroup } from '@/components/ui/field';
import { useAppForm } from '@/lib/form-advanced';
import {
  DATE_FORMATS,
  LANGUAGES,
  TIMEZONES,
  accountSchema,
  defaultAccount,
  saveSettings
} from '../utils/settings-data';
import { SettingsFormActions } from './settings-form-actions';
import { SettingsSection } from './settings-section';

export function AccountSettings({
  initial,
  factorEnabled,
  socialOnly
}: {
  initial: typeof defaultAccount;
  factorEnabled: boolean;
  socialOnly: boolean;
}) {
  const form = useAppForm({
    defaultValues: initial,
    validators: { onSubmit: accountSchema },
    onSubmit: async ({ value, formApi }) => {
      const saved = await saveSettings('account', value).catch(() => null);
      if (!saved) {
        toast.error('Unable to save settings');
        return;
      }
      formApi.reset(saved);
      toast.success('Account preferences saved');
    }
  });

  return (
    <div className='flex flex-col gap-10'>
      <SettingsSection
        title='Account'
        description='Language, region and how dates are shown across the dashboard.'
      >
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit();
          }}
        >
          <FieldGroup>
            <form.AppField
              name='language'
              children={(field) => (
                <field.SelectField
                  label='Language'
                  description='The language used for the interface.'
                  options={LANGUAGES}
                />
              )}
            />
            <form.AppField
              name='timezone'
              children={(field) => (
                <field.ComboboxField
                  label='Timezone'
                  description='Used for timestamps, reports and scheduled emails.'
                  options={TIMEZONES}
                  placeholder='Select a timezone'
                  searchPlaceholder='Search timezones...'
                  emptyMessage='No timezone found.'
                />
              )}
            />
            <form.AppField
              name='dateFormat'
              children={(field) => (
                <field.RadioGroupField label='Date format' options={DATE_FORMATS} />
              )}
            />
            <form.AppForm>
              <SettingsFormActions label='Save preferences' />
            </form.AppForm>
          </FieldGroup>
        </form>
      </SettingsSection>

      {socialOnly ? (
        <Link href='/auth/forgot' className='underline'>
          Set your first password by email
        </Link>
      ) : (
        <AuthForm mode='password' factorEnabled={factorEnabled} />
      )}
    </div>
  );
}
