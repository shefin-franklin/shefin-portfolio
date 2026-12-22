import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import type { Artwork } from '#shared/profile-art';
import { SymbolArt } from './symbol';
import s from './artwork.module.css';

export function ProfileAvatar({
  person,
  className = ''
}: {
  person: Pick<Artwork, 'logo'> & { photo?: string; name: string };
  className?: string;
}) {
  return (
    <Avatar className={s.avatar + ' ' + className}>
      {person.photo && <AvatarImage src={person.photo} alt='' />}
      <AvatarFallback className={s.fallback}>
        <SymbolArt name={person.name} logo={person.logo} />
      </AvatarFallback>
    </Avatar>
  );
}
