'use client';

import { useEffect, useState } from 'react';
import { Check, Globe, Languages } from 'lucide-react';
import { useLocale } from 'next-intl';
import { useSearchParams } from 'next/navigation';

import { usePathname, useRouter } from '@/core/i18n/navigation';
import { localeNames } from '@/config/locale';
import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { cacheSet } from '@/shared/lib/cache';

export function LocaleSelector({
  type = 'icon',
}: {
  type?: 'icon' | 'button' | 'pill';
}) {
  const currentLocale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleSwitchLanguage = (value: string) => {
    if (value !== currentLocale) {
      // Update localStorage to sync with locale detector
      cacheSet('locale', value);
      const query = searchParams?.toString?.() ?? '';
      const href = query ? `${pathname}?${query}` : pathname;
      router.push(href, {
        locale: value,
      });
    }
  };

  // Return a placeholder during SSR to avoid hydration mismatch
  const pill = (
    <span className="text-text-sub hover:text-text inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium">
      <Globe size={16} strokeWidth={1.5} aria-hidden />
      <span className="hidden uppercase sm:inline">{currentLocale}</span>
    </span>
  );

  if (!mounted) {
    if (type === 'pill') return pill;
    return (
      <Button
        variant={type === 'icon' ? 'ghost' : 'outline'}
        size={type === 'icon' ? 'icon' : 'sm'}
        className={
          type === 'icon' ? 'h-auto w-auto p-0' : 'hover:bg-primary/10'
        }
        disabled
      >
        {type === 'icon' ? (
          <Languages size={18} />
        ) : (
          <>
            <Globe size={16} />
            {localeNames[currentLocale]}
          </>
        )}
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {type === 'pill' ? (
          <button
            type="button"
            aria-label={localeNames[currentLocale]}
            className="press rounded-full"
          >
            {pill}
          </button>
        ) : type === 'icon' ? (
          <Button variant="ghost" size="icon" className="h-auto w-auto p-0">
            <Languages size={18} />
          </Button>
        ) : (
          <Button variant="outline" size="sm" className="hover:bg-primary/10">
            <Globe size={16} />
            {localeNames[currentLocale]}
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={10}
        className="border-line min-w-52 rounded-2xl p-1.5 shadow-lg"
      >
        {Object.keys(localeNames)
          .filter(
            (locale) => !pathname.startsWith('/compare/') || locale === 'en'
          )
          .map((locale) => (
            <DropdownMenuItem
              key={locale}
              lang={locale}
              onClick={() => handleSwitchLanguage(locale)}
              className="justify-between rounded-lg px-3 py-2"
            >
              <span>{localeNames[locale]}</span>
              {locale === currentLocale && (
                <Check size={16} className="text-primary" />
              )}
            </DropdownMenuItem>
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
