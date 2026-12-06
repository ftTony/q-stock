import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DeskPage } from "@/components/desk/desk-page";
import { ScopedMessages } from "@/components/providers/scoped-messages";
import { buildPageMetadata } from "@/lib/seo/page-metadata";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "desk" });
  return buildPageMetadata(locale, "/desk", {
    title: t("title"),
    description: t("seoDescription"),
  });
}

export default async function DeskRoute({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <ScopedMessages
      namespaces={[
        "desk",
        "symbol",
        "symbol.optTool",
        "symbolRail",
        "company",
        "watchlist",
        "market",
        "auth",
        "common",
        "portfolio",
        "trading",
        "tradePassword",
        "paperRiskBar",
        "orderRisk",
        "strategies",
      ]}
    >
      <DeskPage />
    </ScopedMessages>
  );
}
