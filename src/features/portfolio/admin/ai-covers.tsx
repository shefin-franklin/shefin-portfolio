import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { applicationHeaders } from '@/lib/applications';
import { Cover } from '../cover';
import type { Entry, Section } from '../entries';

async function request(path: string, body?: object) {
  const result = await fetch('/api/admin/covers' + path, {
    method: body ? 'POST' : 'GET',
    headers: { ...applicationHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await result.json().catch(() => null);
  if (!result.ok || !data) throw Error(data?.error ?? 'Unable to load AI covers.');
  return data;
}
export function AiCovers({
  entry,
  section,
  select
}: {
  entry: Entry;
  section: Section;
  select: (id: string) => void;
}) {
  const generation = useMutation({
    retry: false,
    mutationFn: async (): Promise<string[]> => {
      const { title, tags, summary, content } = entry;
      const { id } = await request('', {
        section,
        title,
        summary,
        tags,
        content: content.slice(0, 1800)
      });
      for (let i = 0; i < 80; i++) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const { choices } = await request('/' + id);
        if (choices) return choices;
      }
      throw Error('Generation timed out. Please try later.');
    }
  });
  return (
    <div className='mb-5 grid gap-3 rounded-xl border p-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='max-w-lg text-sm'>
          <strong>AI covers</strong>
          <p className='text-muted-foreground mt-1 text-xs'>
            Send the title, tags, summary and first 1,800 characters to OpenAI. API charges apply.
          </p>
        </div>
        <Button
          type='button'
          variant='outline'
          disabled={!entry.title.trim() || generation.isPending}
          onClick={() => generation.mutate()}
        >
          {generation.isPending ? 'Creating covers…' : 'Generate 3 covers'}
        </Button>
      </div>
      {generation.error && (
        <p role='alert' className='text-sm text-destructive'>
          {generation.error.message}
        </p>
      )}
      {generation.data && (
        <div className='grid grid-cols-3 gap-3'>
          {generation.data.map((id, i) => (
            <button
              type='button'
              key={id}
              aria-label={'Select AI cover ' + (i + 1)}
              aria-pressed={entry.coverImage === id}
              className='cursor-pointer overflow-hidden rounded-lg aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2'
              onClick={() => select(id)}
            >
              <Cover thumbnail section={section} item={{ ...entry, coverImage: id }} />
            </button>
          ))}
        </div>
      )}
      {entry.coverImage && (
        <p className='text-xs'>AI cover selected. Choose an illustration below to replace it.</p>
      )}
    </div>
  );
}
