import { ClientMessages } from "@/shared/blocks/common/client-messages";
import { ReactNode } from "react";
import { getLocale } from "next-intl/server";
import { ConsoleLayout } from "@/shared/blocks/console/layout";
import { accountUi } from "@/shared/pfp/account-copy";

export async function generateMetadata() {
  const a = accountUi(await getLocale());
  return { title: { absolute: `${a.account} | PFPHive` }, robots: { index: false, follow: false } };
}

export default async function SettingsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const a = accountUi(await getLocale());
  const nav = {
    items: [
      { title: a.profile, url: "/settings/profile", icon: "User" },
      { title: a.credits, url: "/settings/credits", icon: "Coins" },
      { title: a.billing, url: "/settings/billing", icon: "CreditCard" },
      { title: a.payments, url: "/settings/payments", icon: "DollarSign" },
      { title: a.security, url: "/settings/security", icon: "Shield" },
    ],
  };
  const topNav = {
    items: [
      { title: a.generator, url: "/ai-pfp-generator", icon: "Images" },
      { title: a.settings, url: "/settings/profile", icon: "Settings" },
    ],
  };
  return (
    <ClientMessages namespaces={["common.uploader"]}>
      <ConsoleLayout
        title={a.account}
        nav={nav}
        topNav={topNav}
        className="py-10 md:py-14"
      >
        {children}
      </ConsoleLayout>
    </ClientMessages>
  );
}
