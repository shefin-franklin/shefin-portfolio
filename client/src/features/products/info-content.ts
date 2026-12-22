import type { InfobarContent } from '@/components/ui/infobar';

export const productInfoContent: InfobarContent = {
  title: 'Workspace products',
  sections: [
    {
      title: 'Catalog',
      description:
        'Products belong to this workspace. To feature a project on your public portfolio, use Projects in the Portfolio workspace.',
      links: []
    },
    {
      title: 'Add a product',
      description:
        'Choose Add New and enter a name, category, price and description. You can also upload one JPEG, PNG or WebP image up to 5 MB.',
      links: []
    },
    {
      title: 'Update or delete',
      description:
        'Open the menu at the end of a row to update the product or confirm deletion. Deleted products cannot be recovered from the portfolio recycle bin.',
      links: []
    }
  ]
};
