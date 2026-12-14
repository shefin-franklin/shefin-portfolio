'use client';
import { buttonVariants } from '@/components/ui/button';

import { useSyncExternalStore, type MouseEvent } from 'react';
import { useTheme } from 'next-themes';
import { useThemeConfig } from '@/components/themes/active-theme';
import { flushSync } from 'react-dom';
import { IconCheck, IconDeviceLaptop, IconMoon, IconPalette, IconSun } from '@tabler/icons-react';
import { THEMES } from '@/components/themes/theme.config';
import { startThemeTransition } from '@/lib/theme-transition';
import styles from './showcase.module.css';

const modes = [
  { label: 'Light', Icon: IconSun },
  { label: 'Dark', Icon: IconMoon },
  { label: 'Auto', Icon: IconDeviceLaptop }
] as const;
type Mode = (typeof modes)[number]['label'];
type Choice = { palette: string; mode: Mode };
const subscribe = () => () => {};
export function useShowcaseTheme() {
  const { activeTheme: palette, setActiveTheme } = useThemeConfig();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  const mode: Mode = !mounted
    ? 'Dark'
    : theme === 'system'
      ? 'Auto'
      : theme === 'light'
        ? 'Light'
        : 'Dark';
  const choice = { palette, mode };
  function choose(event: MouseEvent<HTMLButtonElement>, patch: Partial<Choice>) {
    const next = { ...choice, ...patch };
    if (next.palette === choice.palette && next.mode === choice.mode) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const origin = event.detail
      ? event
      : { clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2 };
    startThemeTransition(
      () =>
        flushSync(() => {
          if (next.palette !== palette) setActiveTheme(next.palette);
          if (next.mode !== mode)
            setTheme(next.mode === 'Auto' ? 'system' : next.mode.toLowerCase());
        }),
      origin
    );
  }
  return { ...choice, choose, dark: !mounted || resolvedTheme !== 'light' };
}

export function ThemePicker({ palette, mode, choose }: ReturnType<typeof useShowcaseTheme>) {
  return (
    <>
      <button
        className={buttonVariants({
          variant: 'outline',
          size: 'icon-lg',
          className: styles.palette
        })}
        popoverTarget='theme-picker'
        aria-label='Switch color palette'
      >
        <IconPalette size={22} />
      </button>
      <div
        className={styles.picker}
        popover='auto'
        id='theme-picker'
        role='group'
        aria-label='Appearance'
      >
        <strong>Make it yours</strong>
        <p>Choose a palette and appearance for all pages.</p>
        <div className={styles.choices}>
          {THEMES.map(({ value, name }) => (
            <button
              key={value}
              className={buttonVariants({
                variant: palette === value ? 'secondary' : 'outline',
                size: 'sm'
              })}
              aria-pressed={palette === value}
              onClick={(e) => choose(e, { palette: value })}
            >
              <span data-theme={value} aria-hidden />
              {name}
              {palette === value && <IconCheck size={14} aria-hidden />}
            </button>
          ))}
        </div>
        <div className={styles.modes}>
          {modes.map(({ label, Icon }) => (
            <button
              key={label}
              className={buttonVariants({
                variant: mode === label ? 'outline' : 'ghost',
                size: 'sm'
              })}
              aria-pressed={mode === label}
              onClick={(e) => choose(e, { mode: label })}
            >
              <Icon size={15} aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
