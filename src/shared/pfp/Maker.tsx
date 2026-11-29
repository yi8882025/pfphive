'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale } from 'next-intl';

import { Link } from '@/core/i18n/navigation';

import type { PfpImage } from './data';
import { Pic } from './Pic';
import { MAKER_UI, toolLocale } from './tool-copy';

type Ring = 'neon' | 'grad' | 'double' | 'glitch' | 'sparkle' | 'none';
type State = {
  src: string;
  zoom: number;
  ox: number;
  oy: number;
  ring: Ring;
  color: string;
  width: number;
  bg: string;
  glow: boolean;
  grain: boolean;
  shape: 'circle' | 'square';
};

const RINGS: Array<[Ring, string]> = [
  ['neon', 'Neon'],
  ['grad', 'Gradient'],
  ['double', 'Double'],
  ['glitch', 'Glitch'],
  ['sparkle', 'Sparkle'],
  ['none', 'None'],
];
const COLORS = ['#ff5fc8', '#b16cff', '#5ee7ff', '#22c55e', '#ffb36b', '#ef4444', '#ffffff'];
const BGS = ['transparent', '#1e1b4b', '#0b0714', '#ff9ccf', '#5ee7ff', '#ffffff'];
const EXPORTS: Array<[string, number]> = [
  ['Discord', 1024],
  ['Instagram', 1080],
  ['TikTok', 720],
  ['Steam', 184],
];
const GRAD = ['#b16cff', '#ff5fc8', '#ffb36b', '#5ee7ff', '#b16cff'];

/** Draws the avatar at size S (px) on ctx. Pure function of state + loaded image. */
function draw(ctx: CanvasRenderingContext2D, S: number, st: State, img: HTMLImageElement | null) {
  ctx.clearRect(0, 0, S, S);
  const cx = S / 2;
  const cy = S / 2;
  const r = st.ring === 'none' ? 0 : (st.width / 380) * S;
  const pad = r * (st.ring === 'double' ? 1.3 : 1) + (st.glow && st.ring !== 'none' ? 0.05 * S : 0.01 * S);
  const R = S / 2 - pad;
  const shapePath = (rad: number) => {
    ctx.beginPath();
    if (st.shape === 'circle') ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    else ctx.roundRect(cx - rad, cy - rad, rad * 2, rad * 2, rad * 0.3);
  };

  ctx.save();
  shapePath(R);
  ctx.clip();
  if (st.bg !== 'transparent') {
    ctx.fillStyle = st.bg;
    ctx.fillRect(0, 0, S, S);
  }
  if (img && img.naturalWidth) {
    const scale = Math.max((2 * R) / img.naturalWidth, (2 * R) / img.naturalHeight) * st.zoom;
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    ctx.drawImage(img, cx - w / 2 + st.ox * R, cy - h / 2 + st.oy * R, w, h);
  }
  if (st.grain) {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const n = Math.round(S * S * 0.02);
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.12)';
      ctx.fillRect(rnd() * S, rnd() * S, Math.max(1, S / 512), Math.max(1, S / 512));
    }
  }
  ctx.restore();

  if (st.ring === 'none' || r <= 0) return;
  const stroke = (style: string | CanvasGradient, width: number, rad: number, dx = 0, blur = 0, shadow = st.color) => {
    ctx.save();
    ctx.translate(dx, 0);
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    if (blur) {
      ctx.shadowBlur = blur;
      ctx.shadowColor = shadow;
    }
    shapePath(rad);
    ctx.stroke();
    ctx.restore();
  };
  const glow = st.glow ? r * 3 : 0;
  switch (st.ring) {
    case 'neon':
      stroke(st.color, r, R + r / 2, 0, glow);
      if (st.glow) stroke(st.color, r, R + r / 2, 0, glow / 2);
      break;
    case 'grad': {
      const g = typeof ctx.createConicGradient === 'function' ? ctx.createConicGradient(0, cx, cy) : (ctx as CanvasRenderingContext2D).createLinearGradient(0, 0, S, S);
      GRAD.forEach((c, i) => g.addColorStop(i / (GRAD.length - 1), c));
      stroke(g, r, R + r / 2, 0, glow, '#ff5fc8');
      break;
    }
    case 'double':
      stroke(st.color, r * 0.45, R + r * 0.22, 0, glow);
      stroke(st.color, r * 0.45, R + r * 1.05, 0, glow);
      break;
    case 'glitch':
      stroke('#5ee7ff', r * 0.7, R + r / 2, -r * 0.45, glow, '#5ee7ff');
      stroke('#ff5fc8', r * 0.7, R + r / 2, r * 0.45, glow, '#ff5fc8');
      stroke('#ffffff', r * 0.35, R + r / 2);
      break;
    case 'sparkle': {
      stroke(st.color, r * 0.6, R + r * 0.3, 0, glow);
      ctx.save();
      ctx.fillStyle = '#fff';
      ctx.shadowBlur = S * 0.03;
      ctx.shadowColor = st.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${S * 0.16}px sans-serif`;
      ctx.fillText('✦', cx + R * 0.78, cy - R * 0.78);
      ctx.font = `${S * 0.09}px sans-serif`;
      ctx.fillText('✧', cx - R * 0.8, cy + R * 0.72);
      ctx.restore();
      break;
    }
  }
}

function useImage(src: string) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    const im = new Image();
    im.decoding = 'async';
    im.crossOrigin = 'anonymous';
    im.onload = () => setImg(im);
    im.src = src;
  }, [src]);
  return img;
}

/** Small canvas that mirrors the editor at a given CSS size. */
function Mirror({ st, img, size, className }: { st: State; img: HTMLImageElement | null; size: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    draw(ctx, c.width, st, img);
  }, [st, img]);
  return <canvas ref={ref} width={size * 2} height={size * 2} style={{ width: size, height: size }} className={className} aria-hidden="true" />;
}

export function Maker({ library, banner, others }: { library: string[]; banner: PfpImage; others: PfpImage[] }) {
  const m = MAKER_UI[toolLocale(useLocale())];
  const initial: State = {
    src: library[1] ?? library[0],
    zoom: 1.1,
    ox: 0,
    oy: 0,
    ring: 'neon',
    color: '#ff5fc8',
    width: 10,
    bg: '#1e1b4b',
    glow: true,
    grain: false,
    shape: 'circle',
  };
  const [st, setSt] = useState<State>(initial);
  const [hist, setHist] = useState<{ past: State[]; future: State[] }>({ past: [], future: [] });
  const [tab, setTab] = useState<'edit' | 'ai'>('edit');
  const [prompt, setPrompt] = useState('');
  const [fmt, setFmt] = useState<'png' | 'webp'>('png');
  const [target, setTarget] = useState(0);
  const [drag, setDrag] = useState(false);
  const lastKey = useRef<{ k: string; t: number }>({ k: '', t: 0 });
  const canvas = useRef<HTMLCanvasElement>(null);
  const pan = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const img = useImage(st.src);

  const stRef = useRef(st);
  stRef.current = st;

  const update = useCallback((patch: Partial<State>, key = Object.keys(patch).join()) => {
    const prev = stRef.current;
    const now = Date.now();
    const coalesce = lastKey.current.k === key && now - lastKey.current.t < 600;
    lastKey.current = { k: key, t: now };
    if (!coalesce) setHist((h) => ({ past: [...h.past.slice(-40), prev], future: [] }));
    const next = { ...prev, ...patch };
    stRef.current = next;
    setSt(next);
  }, []);

  const undo = () => {
    if (!hist.past.length) return;
    const prev = hist.past[hist.past.length - 1];
    setHist({ past: hist.past.slice(0, -1), future: [stRef.current, ...hist.future] });
    lastKey.current = { k: '', t: 0 };
    stRef.current = prev;
    setSt(prev);
  };
  const redo = () => {
    if (!hist.future.length) return;
    const [next, ...rest] = hist.future;
    setHist({ past: [...hist.past, stRef.current], future: rest });
    lastKey.current = { k: '', t: 0 };
    stRef.current = next;
    setSt(next);
  };

  // query params: ?img=/assets/x.webp (from the lightbox), ?tab=ai, ?prompt=
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const src = q.get('img');
    const base = (process.env.NEXT_PUBLIC_PFP_IMAGE_BASE || '').replace(/\/$/, '');
    const ok = src && ((src.startsWith('/') && !src.startsWith('//')) || (base && src.startsWith(base + '/pfp/')));
    if (src && ok) setSt((s) => ({ ...s, src }));
    if (q.get('tab') === 'ai') setTab('ai');
    const p = q.get('prompt');
    if (p) setPrompt(p.slice(0, 300));
  }, []);

  // main canvas
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (c && ctx) draw(ctx, c.width, st, img);
  }, [st, img]);

  const loadFile = useCallback(
    (file?: File | null) => {
      if (!file || !file.type.startsWith('image/')) return;
      update({ src: URL.createObjectURL(file), zoom: 1.05, ox: 0, oy: 0 }, 'src');
    },
    [update]
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'));
      if (f) loadFile(f);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('paste', onPaste);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('keydown', onKey);
    };
  });

  const exportFile = () => {
    const [name, size] = EXPORTS[target];
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    draw(ctx, size, st, img);
    c.toBlob(
      (blob) => {
        if (!blob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `pfphive-${name.toLowerCase()}-${size}.${fmt}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      },
      fmt === 'png' ? 'image/png' : 'image/webp',
      0.95
    );
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    pan.current = { x: e.clientX, y: e.clientY, ox: st.ox, oy: st.oy };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pan.current) return;
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const R = box.width / 2;
    update({ ox: pan.current.ox + (e.clientX - pan.current.x) / R, oy: pan.current.oy + (e.clientY - pan.current.y) / R }, 'pan');
  };

  const [exName, exSize] = EXPORTS[target];

  return (
    <>
      <div className="ph-ed">
        <div
          className="ph-stg"
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            loadFile(e.dataTransfer.files?.[0]);
          }}
        >
          <div className="ph-stgtop">
            <div className="ph-tabs" role="group" aria-label={m.shape}>
              <button type="button" aria-pressed={st.shape === 'circle'} onClick={() => update({ shape: 'circle' })}>
                {m.avatar}
              </button>
              <button type="button" aria-pressed={st.shape === 'square'} onClick={() => update({ shape: 'square' })}>
                {m.server}
              </button>
            </div>
            <div className="ph-ut">
              <button type="button" onClick={undo} disabled={!hist.past.length} aria-label={m.undo} title={`${m.undo} (Ctrl/⌘+Z)`}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></svg>
              </button>
              <button type="button" onClick={redo} disabled={!hist.future.length} aria-label={m.redo} title={m.redo}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 14 5-5-5-5" /><path d="M20 9H9a5 5 0 0 0 0 10h3" /></svg>
              </button>
              <button type="button" onClick={() => update({ ...initial, src: st.src }, 'reset')} aria-label={m.reset} title={m.reset}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
              </button>
            </div>
          </div>
          <div className="ph-stgc">
            <div className="ph-guides" />
            <div className="ph-cv" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={() => (pan.current = null)} onPointerCancel={() => (pan.current = null)}>
              <canvas ref={canvas} width={760} height={760} role="img" aria-label={m.canvas} />
            </div>
            {drag && <div className="ph-drop">{m.dropHere}</div>}
          </div>
          <div className="ph-zrow">
            <span aria-hidden="true">−</span>
            <input
              type="range"
              min={100}
              max={250}
              value={Math.round(st.zoom * 100)}
              onChange={(e) => update({ zoom: Number(e.target.value) / 100 })}
              aria-label={m.zoom}
            />
            <span aria-hidden="true">+</span>
            <b>{Math.round(st.zoom * 100)}%</b>
          </div>
        </div>

        <div className="ph-mpanel">
          <div className="ph-mtabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'edit'} onClick={() => setTab('edit')}>
              {m.edit}
            </button>
            <button type="button" role="tab" aria-selected={tab === 'ai'} onClick={() => setTab('ai')}>
              {m.ai} <span className="ph-beta">{m.free2}</span>
            </button>
          </div>

          {tab === 'edit' ? (
            <div role="tabpanel">
              <div className="ph-lbl">{m.image}</div>
              <label className="ph-up">
                {m.upload[0]}
                <b>{m.upload[1]}</b>
                {m.upload[2]}
                <input type="file" accept="image/*" onChange={(e) => loadFile(e.target.files?.[0])} />
              </label>
              <div className="ph-lib" role="group" aria-label={m.samples}>
                {library.map((src, i) => (
                  <button key={src} type="button" aria-pressed={st.src === src} onClick={() => update({ src, ox: 0, oy: 0 }, 'src')} aria-label={m.sample(i + 1)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" width={48} height={48} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </button>
                ))}
              </div>
              <div className="ph-lbl">{m.ringStyle}</div>
              <div className="ph-rps" role="group" aria-label={m.ringStyle}>
                {RINGS.map(([k, name]) => (
                  <button key={k} type="button" className="ph-rp" aria-pressed={st.ring === k} onClick={() => update({ ring: k })}>
                    <i className={k} />
                    {m.rings[k] ?? name}
                  </button>
                ))}
              </div>
              <div className="ph-lbl">{m.ringColor}</div>
              <div className="ph-dots" role="group" aria-label={m.ringColor}>
                {COLORS.map((c) => (
                  <button key={c} type="button" style={{ background: c }} aria-label={`${m.ringColor} ${c}`} aria-pressed={st.color === c} onClick={() => update({ color: c })} />
                ))}
              </div>
              <div className="ph-lbl">{m.ringWidth}</div>
              <input type="range" min={0} max={18} value={st.width} onChange={(e) => update({ width: Number(e.target.value) })} aria-label={m.ringWidth} />
              <div className="ph-lbl">{m.bg}</div>
              <div className="ph-bgs" role="group" aria-label={m.bg}>
                {BGS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={c === 'transparent' ? 'ph-trbg' : ''}
                    style={c === 'transparent' ? undefined : { background: c }}
                    aria-label={c === 'transparent' ? m.transparent : `${m.bg} ${c}`}
                    aria-pressed={st.bg === c}
                    onClick={() => update({ bg: c })}
                  />
                ))}
              </div>
              <div className="ph-lbl">{m.effects}</div>
              <div className="ph-tgl">
                <span id="ph-glow">{m.glow}</span>
                <button type="button" role="switch" className="ph-sw2" aria-labelledby="ph-glow" aria-checked={st.glow} onClick={() => update({ glow: !st.glow })} />
              </div>
              <div className="ph-tgl">
                <span id="ph-grain">{m.grain}</span>
                <button type="button" role="switch" className="ph-sw2" aria-labelledby="ph-grain" aria-checked={st.grain} onClick={() => update({ grain: !st.grain })} />
              </div>
              <button type="button" className="ph-btn pri ph-mdl" onClick={exportFile}>
                ⬇ {m.download} {fmt.toUpperCase()} · {exName} {exSize}px
              </button>
            </div>
          ) : (
            <div role="tabpanel" className="ph-aip">
              <div className="ph-lbl">{m.describe}</div>
              <textarea value={prompt} maxLength={300} onChange={(e) => setPrompt(e.target.value)} placeholder={m.placeholder} />
              <div className="ph-lbl">{m.style}</div>
              <div className="ph-opts">
                {m.styleChips.map((s) => (
                  <button key={s} type="button" className="ph-chip" aria-pressed={prompt.toLowerCase().includes(s.toLowerCase())} onClick={() => setPrompt((p) => (p.toLowerCase().includes(s.toLowerCase()) ? p : `${p}${p ? ', ' : ''}${s.toLowerCase()}`))}>
                    {s}
                  </button>
                ))}
              </div>
              <Link href={`/ai-pfp-generator${prompt ? `?prompt=${encodeURIComponent(prompt)}` : ''}`} className="ph-btn pri ph-gbtn">
                {m.openGen}
              </Link>
              <p className="ph-free">{m.aiNote}</p>
            </div>
          )}
        </div>
      </div>

      <div className="ph-lvh">
        <h2>
          {m.live[0]} <span className="ph-gt">{m.live[1]}</span>
        </h2>
        <span className="ph-muted">{m.realSizes}</span>
      </div>
      <div className="ph-lvs">
        <div className="ph-lv">
          <div className="ph-lvt">{m.profile}</div>
          <div className="ph-pcard">
            <div className="ph-bn">
              <Pic img={banner} sizes="400px" decorative />
            </div>
            <div className="ph-pr">
              <Mirror st={st} img={img} size={80} />
              <div className="ph-pn">
                <b>yourname</b>
                <small>{m.pronoun}</small>
              </div>
            </div>
            <div className="ph-pab">
              <small>{m.about}</small>
              <p>{m.aboutText}</p>
            </div>
          </div>
        </div>
        <div className="ph-lv">
          <div className="ph-lvt">{m.members}</div>
          <div className="ph-mlist">
            <small className="ph-mh">{m.online}</small>
            <div className="ph-mrow me">
              <Mirror st={st} img={img} size={32} />
              <b>yourname</b>
              <i className="on" />
            </div>
            {others.slice(0, 3).map((o, i) => (
              <div className="ph-mrow" key={o.id}>
                <span className="ph-o">
                  <Pic img={o} sizes="32px" decorative />
                </span>
                <b>{['kai.exe', 'yuzu', 'vex'][i]}</b>
                <i className={['on', 'id', 'dn'][i]} />
              </div>
            ))}
          </div>
        </div>
        <div className="ph-lv">
          <div className="ph-lvt">{m.chat}</div>
          <div className="ph-chat">
            <div className="ph-msg">
              <span className="ph-o">
                <Pic img={others[0]} sizes="40px" decorative />
              </span>
              <div>
                <b>
                  kai.exe <small>{m.t1}</small>
                </b>
                <p>{m.msg1}</p>
              </div>
            </div>
            <div className="ph-msg">
              <Mirror st={st} img={img} size={40} />
              <div>
                <b className="pk">
                  yourname <small>{m.t2}</small>
                </b>
                <p>{m.msg2}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="ph-xbar">
        <div>
          <small className="ph-muted">{m.fmt}</small>
          <div className="ph-tabs" role="group" aria-label={m.fmt}>
            <button type="button" aria-pressed={fmt === 'png'} onClick={() => setFmt('png')}>
              PNG
            </button>
            <button type="button" aria-pressed={fmt === 'webp'} onClick={() => setFmt('webp')}>
              WebP
            </button>
          </div>
        </div>
        <div>
          <small className="ph-muted">{m.exportFor}</small>
          <div className="ph-tabs" role="group" aria-label={m.exportFor}>
            {EXPORTS.map(([name], i) => (
              <button key={name} type="button" aria-pressed={i === target} onClick={() => setTarget(i)}>
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="ph-xs">
          <b>
            {exSize} × {exSize}
          </b>
          <small className="ph-muted" style={{ display: 'block' }}>
            {st.bg === 'transparent' || st.shape === 'circle' ? m.corners : m.square} · {exName}
          </small>
        </div>
        <button type="button" className="ph-btn pri" style={{ padding: '14px 26px' }} onClick={exportFile}>
          ⬇ {m.download} {fmt.toUpperCase()}
        </button>
      </div>
    </>
  );
}
