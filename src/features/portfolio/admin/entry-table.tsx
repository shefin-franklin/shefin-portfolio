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
import { Cover } from '../cover';
import { postDate, type Entry, type Section } from '../entries';

type Props = {
  direct: boolean;
  locked: boolean;
  section: Section;
  pending: string[];
  items: Entry[];
  edit: (item: Entry) => void;
  saving: boolean;
  save: (items: Entry[]) => void;
};
function makeColumns(
  section: Section,
  edit: Props['edit'],
  pending: string[],
  locked: boolean
): ColumnDef<DataTableFeatures, Entry>[] {
  const blog = section === 'blog';
  const status = (item: Entry) =>
    pending.includes(item.slug)
      ? 'In review'
      : item.published && item.publishAt
        ? 'Scheduled'
        : item.published
          ? 'Published'
          : 'Draft';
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
              disabled={locked}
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
          disabled={locked}
          onClick={() => edit(row.original)}
        >
          <div className='w-16 shrink-0 overflow-hidden rounded-md'>
            <Cover item={row.original} section={section} thumbnail />
          </div>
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
      accessorFn: status,
      enableColumnFilter: true,
      meta: {
        label: 'Status',
        variant: 'multiSelect',
        options: ['In review', 'Scheduled', 'Published', 'Draft'].map((value) => ({
          value,
          label: value
        }))
      },
      size: 150,
      header: ({ column }) => <DataTableColumnHeader column={column} label='Status' />,
      cell: ({ row }) => (
        <Badge variant={row.original.published ? 'secondary' : 'outline'}>
          {row.original.published ? <Icons.circleCheck /> : <Icons.edit />}
          {status(row.original)}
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
            disabled={locked}
            onClick={() => edit(row.original)}
          >
            <Icons.edit />
            Edit
          </Button>
          {status(row.original) === 'Published' && (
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
export function EntryTable({ direct, locked, section, items, edit, saving, save, pending }: Props) {
  const blog = section === 'blog';
  const [columns] = useState(() => makeColumns(section, edit, pending, locked));
  const { table } = useDataTable({
    mode: 'client',
    columns,
    data: items,
    getRowId: (item) => item.slug
  });
  function setPublished(published: boolean) {
    const selected = new Set(table.getSelectedRowIds());
    if (
      !items.some(
        (item) => selected.has(item.slug) && (item.published !== published || item.publishAt)
      )
    ) {
      table.resetRowSelection();
      return;
    }
    if (
      !window.confirm(
        (direct
          ? published
            ? 'Publish '
            : 'Move to drafts: '
          : published
            ? 'Request publication of '
            : 'Request draft status: ') +
          selected.size +
          ' selected entries, including any hidden by filters? This clears their schedules.'
      )
    )
      return;
    save(
      items.map((entry) =>
        selected.has(entry.slug) ? { ...entry, published, publishAt: undefined } : entry
      )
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
            <Button variant='outline' disabled={locked} onClick={() => setPublished(false)}>
              {direct ? 'Move to drafts' : 'Request draft status'}
            </Button>
            <Button disabled={locked} onClick={() => setPublished(true)}>
              {direct ? 'Publish selected' : 'Request publication'}
            </Button>
          </div>
        }
      >
        <DataTableToolbar table={table} />
      </DataTable>
    </div>
  );
}
