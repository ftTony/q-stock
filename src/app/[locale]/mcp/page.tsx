import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MarketingMcpPage } from "@/components/marketing/marketing-mcp-page";
import { ScopedMessages } from "@/components/providers/scoped-messages";
import { buildPageMetadata } from "@/lib/seo/page-metadata";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "mcp" });
  return buildPageMetadata(locale, "/mcp", {
    title: t("title"),
    description: t("lead"),
  });
}

export default async function McpMarketingPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <ScopedMessages namespaces={["marketing", "mcp"]}>
      <MarketingMcpPage />
    </ScopedMessages>
  );
}
