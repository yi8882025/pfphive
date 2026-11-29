'use client';

import { useState } from 'react';

import { Link } from '@/core/i18n/navigation';

import type { PfpImage } from './data';
import { INVISIBLE_SIZES } from './invisible';
import { Pic } from './Pic';

const ACCENTS = ['#b16cff', '#ff5fc8', '#ef4444', '#5ee7ff', '#22c55e', '#ffb36b'];
const ACCENT_TINT: Record<string, string> = {
  '#b16cff': '',
  '#ff5fc8': 'hue-rotate(35deg)',
  '#ef4444': 'hue-rotate(70deg) saturate(1.3)',
  '#5ee7ff': 'hue-rotate(-120deg)',
  '#22c55e': 'hue-rotate(-170deg)',
  '#ffb36b': 'hue-rotate(100deg) saturate(1.1)',
};

/** AI generator teaser panel on tag pages: live preview reacts to the options. */
export function GenTool({ keyword, subjects, images }: { keyword: string; subjects: string[]; images: PfpImage[] }) {
  const [sub, setSub] = useState(0);
  const [acc, setAcc] = useState(0);
  const [mood, setMood] = useState(0);
  const moods = ['Moody', 'Soft', 'Cold', 'Bold'];
  const base = images[sub % images.length];
  const img: PfpImage = { ...base, preview: { ...base.preview, filter: [ACCENT_TINT[ACCENTS[acc]], mood === 0 ? 'brightness(.85)' : mood === 2 ? 'saturate(.7)' : mood === 3 ? 'contrast(1.15) saturate(1.2)' : ''].filter(Boolean).join(' ') || undefined } };
  const q = new URLSearchParams({ prompt: `${keyword}, ${subjects[sub]}`, mood: ['dark', 'dreamy', 'cool', 'cool'][mood] });
  return (
    <div className="ph-gtool">
      <div className="ph-gth">
        <span className="ph-gdot" />
        AI Generator <span className="ph-beta">BETA</span>
      </div>
      <div className="ph-gtb">
        <div className="ph-tpv">
          <div className="ph-tring" style={{ ['--ta' as string]: ACCENTS[acc] }}>
            <Pic img={img} sizes="124px" decorative />
          </div>
          <small>Live preview</small>
        </div>
        <div className="ph-gopts">
          <h2>Make your own {keyword}</h2>
          <div className="ph-lbl">Subject</div>
          <div className="ph-opts" role="group" aria-label="Subject">
            {subjects.map((s, i) => (
              <button key={s} type="button" className="ph-chip" aria-pressed={i === sub} onClick={() => setSub(i)}>
                {s}
              </button>
            ))}
          </div>
          <div className="ph-lbl">Accent</div>
          <div className="ph-dots" role="group" aria-label="Accent color">
            {ACCENTS.map((c, i) => (
              <button key={c} type="button" style={{ background: c }} aria-label={`Accent ${c}`} aria-pressed={i === acc} onClick={() => setAcc(i)} />
            ))}
          </div>
          <div className="ph-lbl">Mood</div>
          <div className="ph-opts" role="group" aria-label="Mood">
            {moods.map((m, i) => (
              <button key={m} type="button" className="ph-chip" aria-pressed={i === mood} onClick={() => setMood(i)}>
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>
      <Link href={`/ai-pfp-generator?${q.toString()}`} className="ph-btn pri ph-gbtn">
        ✦ Generate · 2 free after sign-in
      </Link>
      <p className="ph-free">≈ 15 seconds · private until you share it</p>
    </div>
  );
}

/* ---------------- invisible pfp ---------------- */



/** Builds a fully transparent PNG in the browser and downloads it. Nothing is uploaded. */
export function downloadTransparent(w: number, h: number, name: string) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, 'image/png');
}

export function InvisibleButton({ size = 0, primary = true, label = 'Download invisible pfp', className = '' }: { size?: number; primary?: boolean; label?: string; className?: string }) {
  const s = INVISIBLE_SIZES[size];
  return (
    <button type="button" className={`ph-btn${primary ? ' pri' : ''} ${className}`} onClick={() => downloadTransparent(s.w, s.h, `invisible-pfp-${s.key}-${s.w}x${s.h}.png`)}>
      ⬇ {label}
    </button>
  );
}

/** Copies a Hangul filler character (U+3164), which most apps accept as a visible-blank name. */
export function CopyInvisibleName() {
  const [done, setDone] = useState(false);
  return (
    <>
      <button
        type="button"
        className="ph-btn"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText('ㅤ');
            setDone(true);
            setTimeout(() => setDone(false), 2200);
          } catch {
            setDone(false);
          }
        }}
      >
        ⧉ Copy invisible name
      </button>
      {done && (
        <div className="ph-toast" role="status">
          Invisible name copied — paste it into your display name.
        </div>
      )}
    </>
  );
}
