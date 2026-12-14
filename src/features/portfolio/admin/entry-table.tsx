'use client';
import { useState } from 'react';
import { Subscribe, type ColumnDef } from '@tanstack/react-table';
import { DataTable } from '@/components/data-table/data-table';
import { DataTableToolbar } from '@/components/data-table/data-table-toolbar';
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { useDataTable } from '@/hooks/use-data-table';
import type { DataTableFeatures } from '@/lib/data-table-features';
import { Icons } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { PostCover } from '../post-cover';
import { Cover } from '../cover';
import { postDate, type Entry, type Section } from '../entries';

type Props = {
  section: Section;
  items: Entry[];
  edit: (item: Entry) => void;
  saving: boolean;
  save: (items: Entry[], message: string) => void;
};
function makeColumns(section: Section, edit: Props['edit']): ColumnDef<DataTableFeatures, Entry>[] {
  const blog = section === 'blog';
  return [
    {
      id: 'select',
      size: 44,
      enableHiding: false,
      header: '',
      cell: ({ row }) => (
        <Subscribe source={row.table.store} selector={(state) => !!state.rowSelection[row.id]}>
          {(checked) => (
            <Checkbox
              checked={checked}
              aria-label={'Select ' + row.original.title}
              onCheckedChange={(value) => row.toggleSelected(value)}
            />
          )}
        </Subscribe>
      )
    },
    {
      id: 'title',
      accessorKey: 'title',
      enableHiding: false,
      enableColumnFilter: true,
      meta: {
        label: 'Title',
        placeholder: blog ? 'Search posts...' : 'Search projects...',
        variant: 'text'
      },
      size: 280,
      header: ({ column }) => <DataTableColumnHeader column={column} label='Title' />,
      cell: ({ row }) => (
        <button
          type='button'
          className='flex w-full min-w-0 cursor-pointer items-center gap-3 text-left'
          onClick={() => edit(row.original)}
        >
          {blog ? (
            <span className='w-16 shrink-0 rounded-md'>
              <PostCover slug={row.original.slug} title={row.original.title} />
            </span>
          ) : (
            <div className='w-16 shrink-0 overflow-hidden rounded-md border [--bg:var(--background)] [--ink:var(--foreground)] [--line:var(--border)] [--panel:var(--card)] [&>div]:h-10!'>
              <Cover kind={row.original.cover} />
            </div>
          )}
          <span className='min-w-0'>
            <span className='block truncate font-medium hover:underline'>{row.original.title}</span>
            <span className='text-muted-foreground block truncate text-xs'>
              /{section}/{row.original.slug}
            </span>
          </span>
        </button>
      )
    },
    {
      id: 'status',
      accessorFn: (entry) => (entry.published ? 'Published' : 'Draft'),
      enableColumnFilter: true,
      meta: {
        label: 'Status',
        variant: 'multiSelect',
        options: ['Published', 'Draft'].map((value) => ({ value, label: value }))
      },
      size: 125,
      header: ({ column }) => <DataTableColumnHeader column={column} label='Status' />,
      cell: ({ row }) => (
        <Badge variant={row.original.published ? 'secondary' : 'outline'}>
          {row.original.published ? <Icons.circleCheck /> : <Icons.edit />}
          {row.original.published ? 'Published' : 'Draft'}
        </Badge>
      )
    },
    {
      accessorKey: 'tags',
      size: 200,
      meta: { label: blog ? 'Topics' : 'Technologies' },
      header: blog ? 'Topics' : 'Technologies',
      cell: ({ row }) => (
        <div className='truncate' title={row.original.tags}>
          {row.original.tags || '—'}
        </div>
      )
    },
    blog
      ? {
          accessorKey: 'date',
          meta: { label: 'Post date' },
          header: ({ column }) => <DataTableColumnHeader column={column} label='Post date' />,
          cell: ({ row }) => (row.original.date ? postDate(row.original.date) : '—')
        }
      : {
          accessorKey: 'summary',
          header: 'Summary',
          meta: { label: 'Summary' },
          size: 250,
          cell: ({ row }) => (
            <div className='truncate' title={row.original.summary}>
              {row.original.summary}
            </div>
          )
        },
    {
      id: 'actions',
      size: 120,
      enableHiding: false,
      header: 'Actions',
      cell: ({ row }) => (
        <div className='flex items-center gap-1'>
          <Button
            variant='ghost'
            size='sm'
            aria-label={'Edit ' + row.original.title}
            onClick={() => edit(row.original)}
          >
            <Icons.edit />
            Edit
          </Button>
          {row.original.published && (
            <a
              className='p-1'
              target='_blank'
              rel='noopener'
              href={'/' + section + '/' + row.original.slug}
              aria-label={'View ' + row.original.title}
            >
              <Icons.externalLink size={16} />
            </a>
          )}
        </div>
      )
    }
  ];
}
export function EntryTable({ section, items, edit, saving, save }: Props) {
  const blog = section === 'blog';
  const [columns] = useState(() => makeColumns(section, edit));
  const { table } = useDataTable({
    mode: 'client',
    columns,
    data: items,
    getRowId: (item) => item.slug
  });
  function setPublished(published: boolean) {
    const selected = new Set(table.getSelectedRowIds());
    if (
      !window.confirm(
        (published ? 'Publish ' : 'Move to drafts: ') +
          selected.size +
          ' selected entries, including any hidden by filters?'
      )
    )
      return;
    save(
      items.map((entry) => (selected.has(entry.slug) ? { ...entry, published } : entry)),
      'Publication status updated.'
    );
  }
  return (
    <div className='flex min-h-96 flex-1 flex-col [&_table]:table-fixed' inert={saving}>
      <DataTable
        table={table}
        aria-label={blog ? 'Blog posts' : 'Projects'}
        actionBar={
          <div className='flex flex-wrap justify-end gap-2'>
            <Button variant='outline' onClick={() => table.resetRowSelection()}>
              Clear selection
            </Button>
            <Button variant='outline' onClick={() => setPublished(false)}>
              Move to drafts
            </Button>
            <Button onClick={() => setPublished(true)}>Publish selected</Button>
          </div>
        }
      >
        <DataTableToolbar table={table} />
      </DataTable>
    </div>
  );
}
