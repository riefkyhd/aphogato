import type { Metadata } from "next";
import { unstable_noStore as noStore } from "next/cache";
import { notFound } from "next/navigation";
import { formatMoney } from "@/lib/finance/formatMoney";
import { savedQuotationToDraft } from "@/lib/quotations/db";
import { loadPublicQuotationByToken } from "@/lib/quotations/publicQuotation";
import { PublicQuotationView } from "./PublicQuotationView";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

export async function generateMetadata({
  params,
}: {
  params: { token: string };
}): Promise<Metadata> {
  const quote = await loadPublicQuotationByToken(params.token);
  if (!quote) {
    return {
      title: "Quotation Not Found | Muhammad Hadid Photography",
      robots: { index: false, follow: false },
    };
  }

  const subject =
    quote.project_title?.trim() ||
    quote.client_name?.trim() ||
    quote.quote_number;
  const totalText =
    quote.subtotal > 0
      ? ` · ${formatMoney(quote.subtotal, quote.currency || "IDR")}`
      : "";
  const title = `Quotation · ${subject}`;
  const description = `Quotation ${quote.quote_number}${totalText} — Muhammad Hadid Photography`;

  return {
    title: `${title} | Muhammad Hadid Photography`,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description,
      type: "website",
    },
  };
}

export default async function PublicQuotationPage({
  params,
}: {
  params: { token: string };
}) {
  noStore();

  const quotation = await loadPublicQuotationByToken(params.token);
  if (!quotation) {
    notFound();
  }

  const draft = savedQuotationToDraft(quotation);

  return <PublicQuotationView draft={draft} />;
}
