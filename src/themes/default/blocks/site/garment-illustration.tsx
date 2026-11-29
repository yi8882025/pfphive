import { useTranslations } from 'next-intl';

/**
 * Simple drawing of a T-shirt on a mannequin and as a ghost mannequin
 * image. Shown until real example photos (spec §4, G1) are added.
 */
const TEE =
  'M70 40 L100 28 Q120 44 140 28 L170 40 L200 78 L176 96 L164 84 L164 196 L76 196 L76 84 L64 96 L40 78 Z';

function Panel({ ghost }: { ghost: boolean }) {
  return (
    <svg viewBox="0 0 240 240" className="h-auto w-full" aria-hidden>
      <rect width="240" height="240" rx="12" fill="#FFFFFF" />
      {!ghost && (
        <>
          {/* mannequin neck and stand */}
          <rect x="108" y="10" width="24" height="26" rx="8" fill="#C9C7C0" />
          <rect x="116" y="196" width="8" height="34" fill="#C9C7C0" />
          <rect x="96" y="226" width="48" height="6" rx="3" fill="#C9C7C0" />
        </>
      )}
      <path d={TEE} fill="#4A8FE7" />
      {ghost && (
        // inner back of the neck, seen through the neck opening
        <path d="M100 28 Q120 18 140 28 Q120 44 100 28 Z" fill="#3A79CC" />
      )}
      <path
        d="M100 28 Q120 44 140 28"
        fill="none"
        stroke="#3A79CC"
        strokeWidth="3"
      />
    </svg>
  );
}

export function GarmentIllustration() {
  const t = useTranslations('apparel.example');
  return (
    <figure className="border-line bg-card rounded-2xl border p-3 shadow">
      <div className="grid grid-cols-2 gap-2">
        {[false, true].map((ghost) => (
          <div
            key={String(ghost)}
            className="bg-bg-sub relative rounded-xl p-3"
          >
            <Panel ghost={ghost} />
            <span className="bg-card text-text absolute top-2 left-2 rounded-full px-2 py-0.5 text-xs font-semibold">
              {ghost ? t('output.ghost') : t('input.mannequin')}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="text-text-sub mt-2 px-1 text-sm">
        {t('illustration_caption')}
      </figcaption>
    </figure>
  );
}
