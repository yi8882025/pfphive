import { Link } from '@/core/i18n/navigation';
import { BrandLogo } from '@/shared/blocks/common/brand-logo';
import { Footer as FooterType } from '@/shared/types/blocks/landing';

export function Footer({ footer }: { footer: FooterType }) {
  const year = new Date().getFullYear();
  const brandName = footer.brand?.title || '';

  return (
    <footer className="bg-night text-night-text relative overflow-hidden">
      <div className="shell pt-10 pb-6 md:pt-14">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            {footer.brand && (
              <BrandLogo
                brand={{
                  ...footer.brand,
                  className:
                    '[&_span]:text-night-text [&_span]:font-semibold [&_span]:tracking-tight',
                }}
              />
            )}
            {footer.brand?.description && (
              <p className="text-night-sub mt-3 max-w-[36ch] text-[1.0625rem] leading-relaxed">
                {footer.brand.description}
              </p>
            )}
          </div>

          <div className="grid gap-10 sm:grid-cols-2 md:grid-cols-3 lg:col-span-8 lg:gap-8">
            {footer.nav?.items.map((group) => (
              <div key={group.title}>
                <p className="eyebrow text-night-sub">{group.title}</p>
                <ul className="mt-3 space-y-1.5">
                  {group.children?.map((item) => (
                    <li key={item.url}>
                      <Link
                        href={item.url || ''}
                        className="text-night-text/85 hover:text-night-text text-[0.9375rem] leading-snug hover:underline hover:underline-offset-4"
                      >
                        {item.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="border-night-line text-night-sub mt-8 border-t pt-6 text-xs">
          <p>
            © {year} {brandName}. {footer.copyright}
          </p>
        </div>
      </div>
    </footer>
  );
}
