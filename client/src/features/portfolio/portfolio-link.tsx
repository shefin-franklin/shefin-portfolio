'use client';

import Link from 'next/link';
import type { ComponentProps } from 'react';
import { warm } from './views';

type Props = Pick<
  ComponentProps<typeof Link>,
  'href' | 'className' | 'children' | 'aria-label' | 'aria-current' | 'rel' | 'onClickCapture'
>;

export function PortfolioLink({ children, ...props }: Props) {
  return (
    <Link {...props} prefetch={false} onFocus={warm} onPointerEnter={warm} onTouchStart={warm}>
      {children}
    </Link>
  );
}
