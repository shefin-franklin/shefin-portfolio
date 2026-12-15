'use client';
import { Fragment, useState, type ReactNode } from 'react';
import { IconArrowDown, IconArrowUp, IconSearch } from '@tabler/icons-react';
import { PaginationControls } from '@/components/data-table/data-table-pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell
} from '@/components/ui/table';

type Item = {
  id: string;
  title: string;
  subtitle?: string;
  info?: string;
  status?: string;
  at: string;
  search?: string;
  action?: ReactNode;
  details?: ReactNode;
  alert?: boolean;
};
type Props = {
  label: string;
  primary: string;
  secondary?: string;
  state?: string;
  time?: string;
  filters?: string[];
  items: Item[];
  expand?: string;
  empty?: string;
  initialOpen?: string;
  initialFilter?: string;
};
export function ListTable({
  label,
  primary,
  secondary,
  state,
  time = 'Date',
  filters,
  items,
  expand,
  empty,
  initialOpen,
  initialFilter = 'All'
}: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(initialFilter);
  const [oldest, setOldest] = useState(false);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [opened, open] = useState<string | undefined>(initialOpen);
  const term = query.trim().toLowerCase();
  const matches = items
    .filter(
      (r) =>
        (filter === 'All' || r.status === filter) &&
        [r.title, r.subtitle, r.info, r.status, r.search].join(' ').toLowerCase().includes(term)
    )
    .toSorted((a, b) => (oldest ? 1 : -1) * a.at.localeCompare(b.at));
  // Keep the enquiry opened from the bell in view as newer messages arrive.
  if (initialOpen && opened === initialOpen) {
    const selected = matches.findIndex((row) => row.id === initialOpen);
    if (selected > 0) matches.unshift(...matches.splice(selected, 1));
  }
  const count = Math.max(1, Math.ceil(matches.length / size));
  const index = Math.min(page, count - 1);
  const actions = !!expand || items.some((item) => item.action);
  const columns = 2 + Number(!!secondary) + Number(!!state) + Number(actions);
  return (
    <div className='@container min-w-0 space-y-3 text-sm'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        {filters ? (
          <div className='flex flex-wrap gap-1'>
            {['All', ...filters].map((value) => (
              <Button
                key={value}
                size='sm'
                variant={value === filter ? 'secondary' : 'ghost'}
                aria-pressed={value === filter}
                onClick={() => {
                  setFilter(value);
                  setPage(0);
                }}
              >
                {value}
                <span className='text-muted-foreground tabular-nums'>
                  {value === 'All' ? items.length : items.filter((r) => r.status === value).length}
                </span>
              </Button>
            ))}
          </div>
        ) : (
          <span className='text-muted-foreground'>{matches.length} results</span>
        )}
        <div className='relative w-full @[31rem]:w-60'>
          <IconSearch
            aria-hidden
            className='text-muted-foreground pointer-events-none absolute top-2 left-2.5 size-4'
          />
          <Input
            className='pl-8'
            type='search'
            placeholder={'Search ' + label.toLowerCase()}
            aria-label={'Search ' + label.toLowerCase()}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </div>
      </div>
      <div className='overflow-hidden rounded-lg border'>
        <Table aria-label={label} className='table-auto @[52rem]:table-fixed'>
          <TableHeader className='bg-muted'>
            <TableRow>
              <TableHead scope='col' className='pl-4'>
                {primary}
              </TableHead>
              {secondary && (
                <TableHead scope='col' className='hidden @[52rem]:table-cell'>
                  {secondary}
                </TableHead>
              )}
              {state && (
                <TableHead scope='col' className='hidden w-44 @[41rem]:table-cell'>
                  {state}
                </TableHead>
              )}
              <TableHead
                scope='col'
                className='hidden w-40 @[31rem]:table-cell'
                aria-sort={oldest ? 'ascending' : 'descending'}
              >
                <Button
                  size='sm'
                  variant='ghost'
                  className='-ml-2'
                  onClick={() => {
                    open(undefined);
                    setOldest(!oldest);
                    setPage(0);
                  }}
                >
                  {time}
                  {oldest ? <IconArrowUp /> : <IconArrowDown />}
                </Button>
              </TableHead>
              {actions && (
                <TableHead scope='col' className='w-24 pr-4 text-right @[31rem]:w-40'>
                  Actions
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {!matches.length && (
              <TableRow>
                <TableCell
                  colSpan={columns}
                  className='py-10 text-center text-muted-foreground whitespace-normal'
                >
                  {items.length ? 'No matching results.' : empty || 'No records yet.'}
                </TableCell>
              </TableRow>
            )}
            {matches.slice(index * size, (index + 1) * size).map((item) => {
              const expanded = opened === item.id;
              const badge = (
                <Badge
                  variant={item.alert ? 'destructive' : 'secondary'}
                  className='max-w-full whitespace-normal'
                >
                  {item.status}
                </Badge>
              );
              const stamp = (
                <time suppressHydrationWarning dateTime={item.at}>
                  {new Date(item.at).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short'
                  })}
                </time>
              );
              return (
                <Fragment key={item.id}>
                  <TableRow>
                    <TableCell className='py-3 pl-4 wrap-anywhere whitespace-normal'>
                      <div className='font-medium'>{item.title}</div>
                      {item.subtitle && (
                        <div className='text-muted-foreground text-xs'>{item.subtitle}</div>
                      )}
                      {secondary && (
                        <div className='text-muted-foreground mt-1 line-clamp-2 @[52rem]:hidden'>
                          {item.info}
                        </div>
                      )}
                      {state && <div className='mt-1 @[41rem]:hidden'>{badge}</div>}
                      <div className='text-muted-foreground mt-1 text-xs @[31rem]:hidden'>
                        {stamp}
                      </div>
                    </TableCell>
                    {secondary && (
                      <TableCell className='hidden whitespace-normal @[52rem]:table-cell'>
                        <div className='line-clamp-2 wrap-anywhere'>{item.info}</div>
                      </TableCell>
                    )}
                    {state && <TableCell className='hidden @[41rem]:table-cell'>{badge}</TableCell>}
                    <TableCell className='hidden text-xs text-muted-foreground whitespace-normal @[31rem]:table-cell'>
                      {stamp}
                    </TableCell>
                    {actions && (
                      <TableCell className='pr-4 text-right whitespace-normal'>
                        {item.action ?? (
                          <Button
                            size='sm'
                            variant='outline'
                            aria-expanded={expanded}
                            onClick={() => open(expanded ? undefined : item.id)}
                          >
                            {expanded ? 'Close' : expand}
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                  {expanded && (
                    <TableRow>
                      <TableCell
                        colSpan={columns}
                        className='bg-muted/20 p-4 wrap-anywhere whitespace-normal'
                      >
                        {item.details}
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {matches.length > 10 && (
        <PaginationControls
          pageCount={count}
          pageSizeOptions={[10, 20, 30, 50]}
          pageIndex={index}
          pageSize={size}
          selectedRowCount={0}
          visibleSelectedRowCount={0}
          className='[&>div:first-child]:hidden'
          canPreviousPage={index > 0}
          canNextPage={index < count - 1}
          onPageChange={setPage}
          onPageSizeChange={(next) => {
            setSize(next);
            setPage(0);
          }}
        />
      )}
    </div>
  );
}
