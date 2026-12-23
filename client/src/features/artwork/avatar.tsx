import { preload } from 'react-dom';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import type { Artwork } from '#shared/profile-art';
import { logoStyle } from './colours';
import { SymbolArt } from './symbol';
import s from './artwork.module.css';

export function ProfileAvatar({
  person,
  className = ''
}: {
  person: Artwork & { name: string };
  className?: string;
}) {
  // Start fetching before the avatar primitive mounts its image.
  if (person.photo?.startsWith('https:')) preload(person.photo, { as: 'image' });
  return (
    <Avatar style={logoStyle(person)} className={s.avatar + ' ' + className}>
      {person.photo && <AvatarImage src={person.photo} alt='' />}
      <AvatarFallback className={s.fallback}>
        <SymbolArt name={person.name} logo={person.logo} />
      </AvatarFallback>
    </Avatar>
  );
}
