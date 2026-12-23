'use client';

import { extendForm } from '@/lib/form';
import { SelectField } from '@/components/forms/fields/select-field';
import { CheckboxField } from '@/components/forms/fields/checkbox-field';
import { SwitchField } from '@/components/forms/fields/switch-field';
import { RadioGroupField } from '@/components/forms/fields/radio-group-field';
import { SliderField } from '@/components/forms/fields/slider-field';
import { ComboboxField } from '@/components/forms/fields/combobox-field';
import { DatePickerField, DateRangeField } from '@/components/forms/fields/date-picker-field';
import { OtpField } from '@/components/forms/fields/otp-field';
import { ColorField } from '@/components/forms/fields/color-field';
import { FileUploadField } from '@/components/forms/fields/file-upload-field';
import { CheckboxGroupField } from '@/components/forms/fields/checkbox-group-field';
import { TagsField } from '@/components/forms/fields/tags-field';
import { ToggleGroupField } from '@/components/forms/fields/toggle-group-field';

// Date pickers, uploads and other specialised widgets are only bundled for
// forms that use the extended registry. Both hooks share the same contexts.
export const { useAppForm, withForm } = extendForm({
  fieldComponents: {
    SelectField,
    CheckboxField,
    SwitchField,
    RadioGroupField,
    SliderField,
    ComboboxField,
    DatePickerField,
    DateRangeField,
    OtpField,
    ColorField,
    FileUploadField,
    CheckboxGroupField,
    TagsField,
    ToggleGroupField
  },
  formComponents: {}
});
