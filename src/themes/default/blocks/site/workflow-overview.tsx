import { processingModes } from '@/config/apparel';
import { KeywordPageContent } from '@/config/keyword-pages';
import { Link } from '@/core/i18n/navigation';

/** Visible product facts shared by people and crawlers; no crawler-only content. */
export function WorkflowOverview({
  overview,
}: {
  overview: NonNullable<KeywordPageContent['overview']>;
}) {
  return (
    <section
      aria-label={overview.title}
      className="border-line bg-bg-sub mt-8 rounded-2xl border p-6 md:p-8"
    >
      <h2 className="display-sm">{overview.title}</h2>
      <p className="text-text-sub mt-4 max-w-[80ch] text-base leading-relaxed">
        {overview.answer}
      </p>
      <dl className="mt-6 grid gap-6 md:grid-cols-3">
        {overview.facts.map((fact) => (
          <div key={fact.title}>
            <dt className="font-semibold">{fact.title}</dt>
            <dd className="text-text-sub mt-2 text-sm leading-relaxed">
              {fact.body}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-text-sub border-line mt-6 border-t pt-5 text-sm leading-relaxed">
        Standard: {processingModes.standard.creditsPerImage} credits per
        generation. Sign in with email or Google. After email verification, new
        accounts can try 1 Standard generation with a watermarked preview.
        Failed generations return the charge.
      </p>
      <nav
        aria-label="Workflow details"
        className="mt-5 flex flex-wrap gap-x-7 gap-y-3 text-sm"
      >
        {overview.links.map((link) => (
          <Link key={link.href} href={link.href} className="link-u">
            {link.title}
          </Link>
        ))}
      </nav>
    </section>
  );
}
