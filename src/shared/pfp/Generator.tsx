'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { useLocale } from 'next-intl';

import { GEN_COLORS, GEN_FORMATS, GEN_MOODS, GEN_STYLES, GEN_SUBJECTS } from '@/config/pfp-generator';
import { Link } from '@/core/i18n/navigation';

import { GEN_UI, toolLocale } from './tool-copy';

type Me = { signedIn: boolean; emailVerified?: boolean; credits?: number; cost: number; ready: boolean };
type Task = {
  id: string;
  status: string;
  format: 'pfp' | 'banner';
  style: string;
  subject: string;
  mood: string;
  color: string;
  description: string;
  url: string | null;
  error: string | null;
};

const STEP = ['pending', 'processing'];
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16)));

function Chips<T extends { id: string; name: string }>({ list, value, onPick, label, names }: { list: readonly T[]; value: string; onPick: (id: string) => void; label: string; names: Record<string, string> }) {
  return (
    <div className="ph-opts" role="radiogroup" aria-label={label}>
      {list.map((o) => (
        <button key={o.id} type="button" role="radio" className="ph-chip" aria-checked={o.id === value} aria-pressed={o.id === value} onClick={() => onPick(o.id)}>
          {names[o.id] ?? o.name}
        </button>
      ))}
    </div>
  );
}

export function Generator() {
  const g = GEN_UI[toolLocale(useLocale())];
  const [me, setMe] = useState<Me | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [style, setStyle] = useState('anime');
  const [subject, setSubject] = useState('girl');
  const [mood, setMood] = useState('dark');
  const [color, setColor] = useState('purple');
  const [format, setFormat] = useState<'pfp' | 'banner'>('pfp');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const results = useRef<HTMLDivElement>(null);

  const loadMe = useCallback(() => {
    fetch('/api/pfp/gen/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => j.code === 0 && setMe(j.data))
      .catch(() => setMe({ signedIn: false, cost: 1, ready: false }));
  }, []);

  useEffect(() => {
    loadMe();
    const q = new URLSearchParams(window.location.search);
    const p = q.get('prompt');
    if (p) setDescription(p.slice(0, 300));
    const pickIf = (key: string, list: readonly { id: string }[], set: (v: any) => void) => {
      const v = q.get(key);
      if (v && list.some((o) => o.id === v)) set(v);
    };
    pickIf('style', GEN_STYLES, setStyle);
    pickIf('subject', GEN_SUBJECTS, setSubject);
    pickIf('mood', GEN_MOODS, setMood);
    pickIf('color', GEN_COLORS, setColor);
    pickIf('format', GEN_FORMATS, setFormat);
  }, [loadMe]);

  useEffect(() => {
    if (!me?.signedIn) return;
    fetch('/api/pfp/gen/list', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => j.code === 0 && setTasks(j.data));
  }, [me?.signedIn]);

  // poll running tasks
  const running = tasks.filter((t) => STEP.includes(t.status)).map((t) => t.id).join(',');
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(async () => {
      for (const id of running.split(',')) {
        const r = await fetch('/api/pfp/gen/query', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) }).then((x) => x.json()).catch(() => null);
        if (r?.code === 0) {
          setTasks((ts) => ts.map((t) => (t.id === id ? r.data : t)));
          if (!STEP.includes(r.data.status)) loadMe();
        }
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [running, loadMe]);

  async function generate() {
    setError('');
    setBusy(true);
    try {
      const r = await fetch('/api/pfp/gen/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: uuid(), style, subject, mood, color, format, description }),
      }).then((x) => x.json());
      if (r.code !== 0) {
        setError(r.message);
        return;
      }
      setTasks((ts) => [r.data, ...ts.filter((t) => t.id !== r.data.id)]);
      loadMe();
      results.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch {
      setError('request_failed');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    const r = await fetch('/api/pfp/gen/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) }).then((x) => x.json());
    if (r.code === 0) setTasks((ts) => ts.filter((t) => t.id !== id));
  }

  const cost = me?.cost ?? 1;
  const callback = encodeURIComponent('/ai-pfp-generator');
  let cta: ReactNode;
  if (!me) cta = <button type="button" className="ph-btn pri ph-gbtn" disabled>{g.loading}</button>;
  else if (!me.signedIn)
    cta = (
      <Link href={`/sign-up?callbackUrl=${callback}`} className="ph-btn pri ph-gbtn">
        {g.signUp}
      </Link>
    );
  else if (!me.emailVerified)
    cta = (
      <Link href="/verify-email" className="ph-btn pri ph-gbtn">
        {g.verify}
      </Link>
    );
  else if ((me.credits ?? 0) < cost)
    cta = (
      <Link href="/pricing" className="ph-btn pri ph-gbtn">
        {g.buy}
      </Link>
    );
  else
    cta = (
      <button type="button" className="ph-btn pri ph-gbtn" onClick={generate} disabled={busy}>
        {busy ? g.starting : g.generate(cost)}
      </button>
    );

  const colorHex = GEN_COLORS.find((c) => c.id === color)?.hex;

  return (
    <div className="ph-gen">
      <div className="ph-gtool ph-genp">
        <div className="ph-gth">
          <span className="ph-gdot" />
          {g.title}
          {me?.signedIn && (
            <span className="ph-gcred">
              {g.credits(me.credits ?? 0)} · <Link href="/pricing">{g.getMore}</Link>
            </span>
          )}
        </div>

        <label className="ph-lbl" htmlFor="ph-gdesc">
          {g.describe} <span className="ph-muted">{g.optional}</span>
        </label>
        <div className="ph-aip">
          <textarea id="ph-gdesc" value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} placeholder={g.placeholder} />
        </div>
        <div className="ph-gidea">
          <button type="button" className="ph-btn sm" onClick={() => setDescription(g.ideas[Math.floor(Math.random() * g.ideas.length)])}>
            {g.surprise}
          </button>
          <span className="ph-muted">{description.length}/300</span>
        </div>

        <div className="ph-lbl">{g.style}</div>
        <Chips list={GEN_STYLES} value={style} onPick={setStyle} label={g.style} names={g.names} />
        <div className="ph-lbl">{g.subject}</div>
        <Chips list={GEN_SUBJECTS} value={subject} onPick={setSubject} label={g.subject} names={g.names} />
        <div className="ph-lbl">{g.mood}</div>
        <Chips list={GEN_MOODS} value={mood} onPick={setMood} label={g.mood} names={g.names} />
        <div className="ph-lbl">{g.color}</div>
        <div className="ph-dots" role="radiogroup" aria-label={g.color}>
          {GEN_COLORS.map((c) => (
            <button key={c.id} type="button" role="radio" style={{ background: c.hex }} aria-label={g.names[c.id] ?? c.name} title={g.names[c.id] ?? c.name} aria-checked={c.id === color} aria-pressed={c.id === color} onClick={() => setColor(c.id)} />
          ))}
        </div>
        <div className="ph-lbl">{g.format}</div>
        <Chips list={GEN_FORMATS} value={format} onPick={(v) => setFormat(v as 'pfp' | 'banner')} label={g.format} names={g.names} />

        {cta}
        {error && (
          <p className="ph-gerr" role="alert">
            {g.errors[error] ?? g.failed}
            {error === 'insufficient_credits' && (
              <>
                {' '}
                <Link href="/pricing">{g.seePacks}</Link>
              </>
            )}
          </p>
        )}
        <p className="ph-free">{g.note}</p>
      </div>

      <div className="ph-genr" ref={results} aria-live="polite">
        <div className="ph-genrh">
          <h2>{g.creations}</h2>
          {tasks.length > 0 && <span className="ph-muted">{g.saved(tasks.length)}</span>}
        </div>
        {tasks.length === 0 ? (
          <div className="ph-genempty">
            <div className="ph-genring" style={{ ['--ta' as string]: colorHex }}>
              <span>✦</span>
            </div>
            <p>{me?.signedIn ? g.emptyIn : g.emptyOut}</p>
          </div>
        ) : (
          <div className="ph-gengrid">
            {tasks.map((t) => (
              <figure key={t.id} className={`ph-gencard ${t.format === 'banner' ? 'wide' : ''}`}>
                {t.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.url} alt={`AI ${t.style} ${t.subject} pfp, ${t.mood}, ${t.color}`} loading="lazy" />
                ) : (
                  <div className={`ph-genph ${t.error ? 'err' : ''}`}>{t.error ? t.error : <span className="ph-gspin" aria-label={g.generating} />}</div>
                )}
                <figcaption>
                  {t.url && (
                    <>
                      <a className="ph-btn sm pri" href={`${t.url}&download=1`} download>
                        {g.download}
                      </a>
                      <Link className="ph-btn sm" href={`/discord-pfp-maker?img=${encodeURIComponent(t.url)}`}>
                        {g.addRing}
                      </Link>
                    </>
                  )}
                  {!STEP.includes(t.status) && (
                    <button type="button" className="ph-btn sm ph-gdel" aria-label={g.del} onClick={() => remove(t.id)}>
                      ✕
                    </button>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
