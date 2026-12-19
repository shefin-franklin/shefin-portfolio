'use client';
import { IconBrandWhatsapp } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';

export function WhatsApp({ url }: { url?: string }) {
  return (
    <Button
      variant='outline'
      size={url ? 'sm' : 'default'}
      onClick={() => {
        const address = url ?? location.origin + location.pathname;
        window.open(
          'https://wa.me/?text=' + encodeURIComponent(address),
          '_blank',
          'noopener,noreferrer'
        );
      }}
    >
      <IconBrandWhatsapp aria-hidden />
      WhatsApp
    </Button>
  );
}
