import "@/config/style/global.css";
import { notFound } from "next/navigation";
import { localeTags, locales } from "@/config/locale";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getClientMessages } from "@/shared/blocks/common/client-messages";
import { ThemeProvider } from "@/core/theme/provider";
import { AppContextProvider } from "@/shared/contexts/app";
import { Toaster } from "@/shared/components/ui/sonner";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "anime" });
  const indexable = process.env.SITE_INDEXABLE === 'true';
  return {
    title: { default: "PFPHive", template: "%s | PFPHive" },
    description: t("hero_description"),
    icons: { icon: "/anime-logo.svg" },
    robots: { index: indexable, follow: indexable },
  };
}
export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!locales.includes(locale)) notFound();
  setRequestLocale(locale);
  return (
    <html lang={localeTags[locale] || locale} suppressHydrationWarning>
      <body>
        <NextIntlClientProvider messages={await getClientMessages(["anime"])}>
          <ThemeProvider>
            <AppContextProvider>
              {children}
              <Toaster />
            </AppContextProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
