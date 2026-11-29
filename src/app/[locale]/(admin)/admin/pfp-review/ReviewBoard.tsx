'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';

import { Link, useRouter } from '@/core/i18n/navigation';

import { altAction, reviewAction, tagsAction } from './actions';

export type ReviewItem = {
  id: number;
  src: string;
  type: string;
  status: string;
  batch: string;
  prompt: string;
  alt: string;
  mainColor: string;
  rejectReason: string;
  setId: number | null;
  tags: string[];
};

type Batch = { batch: string; total: number; published: number; rejected: number; review: number; costUsd: number; passRate: number | null };

const REASONS = ['Deformed', 'Extra fingers / broken anatomy', 'Garbled text / watermark', 'Unreadable at 128px', 'Muddy colors', 'Too similar to another', 'Looks like a known character', 'Not safe'];
const GATE = ['Subject not deformed', 'No extra fingers / broken structure', 'No garbled text', 'Readable at 128px', 'Clean colors'];
const STATUS_LABEL: Record<string, string> = { review: 'To review', published: 'Published', rejected: 'Rejected', draft: 'Draft', all: 'All' };

const btn = 'inline-flex items-center justify-center gap-1 rounded-md border px-3 py-1.5 text-sm font-medium transition hover:bg-muted disabled:opacity-40';

export function ReviewBoard({
  items: initial,
  total,
  page,
  pageSize,
  status,
  batch,
  counts,
  batches,
  vocab,
}: {
  items: ReviewItem[];
  total: number;
  page: number;
  pageSize: number;
  status: string;
  batch: string;
  counts: Record<string, number>;
  batches: Batch[];
  vocab: Record<string, string[]>;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [focus, setFocus] = useState(0);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setItems(initial);
    setFocus(0);
    setSelected(new Set());
  }, [initial]);

  const cur = items[focus];
  const href = (q: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const merged = { status, batch, ...q };
    Object.entries(merged).forEach(([k, v]) => v !== undefined && v !== '' && p.set(k, String(v)));
    return `/admin/pfp-review?${p.toString()}`;
  };

  const flash = (t: string) => {
    setMsg(t);
    setTimeout(() => setMsg(''), 2200);
  };

  const act = useCallback(
    (ids: number[], action: 'publish' | 'reject' | 'review', reason = '') => {
      if (!ids.length) return;
      const nextStatus = action === 'publish' ? 'published' : action === 'reject' ? 'rejected' : 'review';
      // optimistic: drop from the list when it no longer matches the filter
      setItems((list) =>
        status === 'all' || status === nextStatus ? list.map((i) => (ids.includes(i.id) ? { ...i, status: nextStatus, rejectReason: reason } : i)) : list.filter((i) => !ids.includes(i.id))
      );
      setSelected(new Set());
      setRejecting(false);
      start(async () => {
        try {
          await reviewAction(ids, action, reason);
          flash(`${ids.length} → ${STATUS_LABEL[nextStatus]}`);
          router.refresh();
        } catch {
          flash('Failed — reloading');
          router.refresh();
        }
      });
    },
    [router, status]
  );

  const targetIds = useCallback(() => (selected.size ? [...selected] : cur ? [cur.id] : []), [selected, cur]);

  const columns = () => {
    const el = grid.current;
    if (!el || el.children.length < 2) return 1;
    const top = (el.children[0] as HTMLElement).offsetTop;
    let n = 0;
    for (const c of Array.from(el.children)) if ((c as HTMLElement).offsetTop === top) n++;
    return Math.max(1, n);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      if (rejecting) {
        const n = Number(e.key);
        if (n >= 1 && n <= REASONS.length) {
          e.preventDefault();
          act(targetIds(), 'reject', REASONS[n - 1]);
        }
        if (e.key === 'Escape') setRejecting(false);
        return;
      }
      const cols = columns();
      const move = (d: number) => {
        e.preventDefault();
        setFocus((f) => Math.min(items.length - 1, Math.max(0, f + d)));
      };
      switch (e.key) {
        case 'ArrowRight':
          return move(1);
        case 'ArrowLeft':
          return move(-1);
        case 'ArrowDown':
          return move(cols);
        case 'ArrowUp':
          return move(-cols);
        case 'a':
        case 'A':
          e.preventDefault();
          return act(e.shiftKey ? [...selected] : targetIds(), 'publish');
        case 'r':
        case 'R':
          e.preventDefault();
          return setRejecting(true);
        case 'u':
        case 'U':
          e.preventDefault();
          return act(targetIds(), 'review');
        case 'x':
        case 'X':
        case ' ':
          if (!cur) return;
          e.preventDefault();
          return setSelected((s) => {
            const n = new Set(s);
            if (n.has(cur.id)) n.delete(cur.id);
            else n.add(cur.id);
            return n;
          });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    grid.current?.children[focus]?.scrollIntoView({ block: 'nearest' });
  }, [focus]);

  const curBatch = useMemo(() => batches.find((b) => b.batch === batch), [batches, batch]);
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      {/* filters */}
      <div className="flex flex-wrap items-center gap-2">
        {Object.keys(STATUS_LABEL).map((s) => (
          <Link key={s} href={href({ status: s, page: undefined })} className={`${btn} ${s === status ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90' : ''}`}>
            {STATUS_LABEL[s]}
            {s !== 'all' && <span className="opacity-70">{counts[s] ?? 0}</span>}
          </Link>
        ))}
        <select
          className="ml-auto rounded-md border bg-background px-3 py-1.5 text-sm"
          value={batch}
          onChange={(e) => router.push(href({ batch: e.target.value, page: undefined }))}
          aria-label="Batch"
        >
          <option value="">All batches</option>
          {batches.map((b) => (
            <option key={b.batch} value={b.batch === '(no batch)' ? '' : b.batch}>
              {b.batch} · {b.total}
            </option>
          ))}
        </select>
      </div>

      {/* batch report */}
      <div className="grid gap-3 md:grid-cols-[1fr_auto]">
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr>
                <th className="px-3 py-2">Batch</th>
                <th className="px-3 py-2">Images</th>
                <th className="px-3 py-2">Published</th>
                <th className="px-3 py-2">Rejected</th>
                <th className="px-3 py-2">To review</th>
                <th className="px-3 py-2">Pass rate</th>
                <th className="px-3 py-2">Cost</th>
              </tr>
            </thead>
            <tbody>
              {batches.length === 0 && (
                <tr>
                  <td className="px-3 py-3 text-muted-foreground" colSpan={7}>
                    No batches yet. Import one with <code>npx tsx scripts/pfp-import.ts &lt;manifest.json&gt;</code>.
                  </td>
                </tr>
              )}
              {batches.slice(0, 6).map((b) => (
                <tr key={b.batch} className={`border-t ${b.batch === curBatch?.batch ? 'bg-primary/5' : ''}`}>
                  <td className="px-3 py-2 font-medium">{b.batch}</td>
                  <td className="px-3 py-2">{b.total}</td>
                  <td className="px-3 py-2">{b.published}</td>
                  <td className="px-3 py-2">{b.rejected}</td>
                  <td className="px-3 py-2">{b.review}</td>
                  <td className={`px-3 py-2 font-semibold ${b.passRate !== null && b.passRate < 0.6 ? 'text-red-600' : ''}`}>
                    {b.passRate === null ? '—' : `${Math.round(b.passRate * 100)}%`}
                    {b.passRate !== null && b.passRate < 0.6 && b.published + b.rejected >= 20 && <span className="ml-2 text-xs font-normal">below 60% — stop and fix the prompt</span>}
                  </td>
                  <td className="px-3 py-2">${b.costUsd.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rounded-lg border p-3 text-sm">
          <div className="mb-1 font-semibold">Publish only if</div>
          <ul className="list-inside list-disc space-y-0.5 text-muted-foreground">
            {GATE.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* bulk bar */}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">
          {total} images · page {page}/{pages}
          {selected.size > 0 && ` · ${selected.size} selected`}
        </span>
        <button type="button" className={btn} onClick={() => setSelected(new Set(items.map((i) => i.id)))} disabled={!items.length}>
          Select page
        </button>
        <button type="button" className={btn} onClick={() => setSelected(new Set())} disabled={!selected.size}>
          Clear
        </button>
        <button type="button" className={`${btn} border-green-600 text-green-700`} onClick={() => act([...selected], 'publish')} disabled={!selected.size || pending}>
          ✓ Approve selected
        </button>
        <button type="button" className={`${btn} border-red-600 text-red-700`} onClick={() => setRejecting(true)} disabled={!selected.size || pending}>
          ✕ Reject selected
        </button>
        {msg && <span className="ml-auto rounded bg-muted px-2 py-1">{msg}</span>}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        {/* grid */}
        <div>
          {items.length === 0 ? (
            <div className="rounded-lg border p-10 text-center text-muted-foreground">Nothing here.</div>
          ) : (
            <div ref={grid} className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
              {items.map((it, i) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={(e) => {
                    setFocus(i);
                    if (e.shiftKey || e.metaKey || e.ctrlKey)
                      setSelected((s) => {
                        const n = new Set(s);
                        if (n.has(it.id)) n.delete(it.id);
                        else n.add(it.id);
                        return n;
                      });
                  }}
                  className={`relative overflow-hidden rounded-lg border-2 text-left ${i === focus ? 'border-primary ring-2 ring-primary/40' : 'border-transparent'} ${selected.has(it.id) ? 'outline outline-2 outline-offset-2 outline-sky-500' : ''}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.src} alt={it.alt} loading="lazy" className={`w-full bg-muted object-cover ${it.type === 'banner' ? 'aspect-[5/2]' : 'aspect-square'}`} />
                  <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 text-[10px] text-white">
                    #{it.id} · {it.type}
                  </span>
                  {it.status !== 'review' && (
                    <span className={`absolute right-1 top-1 rounded px-1.5 text-[10px] text-white ${it.status === 'published' ? 'bg-green-600' : it.status === 'rejected' ? 'bg-red-600' : 'bg-gray-600'}`}>{it.status}</span>
                  )}
                  {selected.has(it.id) && <span className="absolute bottom-1 right-1 rounded-full bg-sky-500 px-1.5 text-xs text-white">✓</span>}
                </button>
              ))}
            </div>
          )}
          {pages > 1 && (
            <div className="mt-4 flex gap-2">
              {page > 1 && (
                <Link className={btn} href={href({ page: page - 1 })}>
                  ← Prev
                </Link>
              )}
              {page < pages && (
                <Link className={btn} href={href({ page: page + 1 })}>
                  Next →
                </Link>
              )}
            </div>
          )}
        </div>

        {/* detail panel */}
        <aside className="h-fit space-y-3 rounded-lg border p-4 lg:sticky lg:top-4">
          {!cur ? (
            <p className="text-sm text-muted-foreground">Select an image.</p>
          ) : (
            <Detail key={cur.id} it={cur} vocab={vocab} pending={pending} rejecting={rejecting} setRejecting={setRejecting} act={act} targetIds={targetIds} onSaved={flash} />
          )}
        </aside>
      </div>
    </div>
  );
}

function Detail({
  it,
  vocab,
  pending,
  rejecting,
  setRejecting,
  act,
  targetIds,
  onSaved,
}: {
  it: ReviewItem;
  vocab: Record<string, string[]>;
  pending: boolean;
  rejecting: boolean;
  setRejecting: (b: boolean) => void;
  act: (ids: number[], a: 'publish' | 'reject' | 'review', reason?: string) => void;
  targetIds: () => number[];
  onSaved: (m: string) => void;
}) {
  const [tags, setTags] = useState(it.tags);
  const [alt, setAlt] = useState(it.alt);
  const [saving, start] = useTransition();
  const dirty = tags.join() !== it.tags.join();
  const toggle = (s: string) => setTags((t) => (t.includes(s) ? t.filter((x) => x !== s) : [...t, s]));

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={it.src} alt={it.alt} className={`w-full rounded-md bg-muted object-cover ${it.type === 'banner' ? 'aspect-[5/2]' : 'aspect-square'}`} />
      {it.type !== 'banner' && (
        <div className="flex items-end gap-4 rounded-md bg-[#1e1f22] p-3 text-xs text-[#949ba4]">
          {[128, 80, 40, 32].map((px) => (
            <div key={px} className="flex flex-col items-center gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.src} alt="" width={px} height={px} className="rounded-full object-cover" style={{ width: px, height: px }} />
              {px}px
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <button type="button" className={`${btn} flex-1 border-green-600 bg-green-600 text-white hover:bg-green-700`} disabled={pending} onClick={() => act(targetIds(), 'publish')}>
          ✓ Approve <kbd className="opacity-70">A</kbd>
        </button>
        <button type="button" className={`${btn} flex-1 border-red-600 text-red-700`} disabled={pending} onClick={() => setRejecting(!rejecting)}>
          ✕ Reject <kbd className="opacity-70">R</kbd>
        </button>
        {it.status !== 'review' && (
          <button type="button" className={btn} disabled={pending} onClick={() => act(targetIds(), 'review')} title="Back to review (U)">
            ↺
          </button>
        )}
      </div>
      {rejecting && (
        <div className="space-y-1 rounded-md border border-red-300 p-2">
          <div className="text-xs font-semibold text-red-700">Reason (press 1–{REASONS.length}, Esc to cancel)</div>
          {REASONS.map((r, i) => (
            <button key={r} type="button" className="block w-full rounded px-2 py-1 text-left text-sm hover:bg-red-50" onClick={() => act(targetIds(), 'reject', r)}>
              <b className="mr-2">{i + 1}</b>
              {r}
            </button>
          ))}
        </div>
      )}
      {it.rejectReason && <p className="text-xs text-red-700">Rejected: {it.rejectReason}</p>}

      <label className="block text-xs font-semibold">
        Alt text
        <input
          className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm font-normal"
          value={alt}
          maxLength={160}
          onChange={(e) => setAlt(e.target.value)}
          onBlur={() => alt !== it.alt && start(async () => (await altAction(it.id, alt), onSaved('Alt text saved')))}
        />
      </label>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold">
          Tags
          <button
            type="button"
            className={`${btn} py-0.5 text-xs`}
            disabled={!dirty || saving}
            onClick={() => start(async () => (await tagsAction(it.id, tags), onSaved('Tags saved')))}
          >
            {saving ? 'Saving…' : 'Save tags'}
          </button>
        </div>
        {Object.entries(vocab).map(([dim, slugs]) => (
          <div key={dim}>
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{dim}</div>
            <div className="mt-0.5 flex flex-wrap gap-1">
              {slugs.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggle(s)}
                  className={`rounded-full border px-2 py-0.5 text-xs ${tags.includes(s) ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground'}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <details className="text-xs">
        <summary className="cursor-pointer font-semibold">
          Prompt · batch {it.batch || '—'} · {it.mainColor}
        </summary>
        <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{it.prompt || '—'}</p>
      </details>
    </>
  );
}
