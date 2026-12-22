import type { InfobarContent } from '@/components/ui/infobar';

export const usersInfoContent: InfobarContent = {
  title: 'Workspace directory',
  sections: [
    {
      title: 'Directory records',
      description:
        'These records belong to the selected workspace. Adding a person here does not create a login or send an invitation.',
      links: []
    },
    {
      title: 'Sign-in access',
      description:
        'Open Authentication to manage accounts, invitations and access for this application.',
      links: []
    }
  ]
};
