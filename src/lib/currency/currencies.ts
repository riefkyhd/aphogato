export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
  decimals: number;
  locale: string;
}

export const SUPPORTED_CURRENCIES: CurrencyInfo[] = [
  {
    code: "IDR",
    name: "Indonesian Rupiah",
    symbol: "Rp",
    decimals: 0,
    locale: "id-ID",
  },
  {
    code: "SGD",
    name: "Singapore Dollar",
    symbol: "S$",
    decimals: 2,
    locale: "en-SG",
  },
  {
    code: "USD",
    name: "US Dollar",
    symbol: "$",
    decimals: 2,
    locale: "en-US",
  },
  {
    code: "MYR",
    name: "Malaysian Ringgit",
    symbol: "RM",
    decimals: 2,
    locale: "ms-MY",
  },
  {
    code: "AUD",
    name: "Australian Dollar",
    symbol: "A$",
    decimals: 2,
    locale: "en-AU",
  },
  {
    code: "EUR",
    name: "Euro",
    symbol: "€",
    decimals: 2,
    locale: "de-DE",
  },
  {
    code: "GBP",
    name: "British Pound",
    symbol: "£",
    decimals: 2,
    locale: "en-GB",
  },
  {
    code: "JPY",
    name: "Japanese Yen",
    symbol: "¥",
    decimals: 0,
    locale: "ja-JP",
  },
];

export function getCurrencyInfo(code?: string | null): CurrencyInfo {
  const normalized = (code || "IDR").trim().toUpperCase();
  const match = SUPPORTED_CURRENCIES.find((c) => c.code === normalized);
  if (match) return match;

  return {
    code: normalized,
    name: normalized,
    symbol: normalized,
    decimals: 2,
    locale: "en-US",
  };
}

const numberFormatterCache = new Map<string, Intl.NumberFormat>();

function getNumberFormatter(locale: string, decimals: number): Intl.NumberFormat {
  const key = `${locale}:${decimals}`;
  let formatter = numberFormatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: "decimal",
      maximumFractionDigits: decimals,
      minimumFractionDigits: decimals,
    });
    numberFormatterCache.set(key, formatter);
  }
  return formatter;
}

export function formatCurrency(
  amount: number,
  currencyCode: string = "IDR"
): string {
  const info = getCurrencyInfo(currencyCode);
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const sign = safeAmount < 0 ? "-" : "";
  const formattedNumber = getNumberFormatter(info.locale, info.decimals).format(
    Math.abs(safeAmount)
  );
  // Explicit symbol prefix guarantees identical SSR/client output across Node, Chromium, and WebKit ICU.
  const spacer = info.code === "IDR" || info.code === "MYR" ? " " : "";
  return `${sign}${info.symbol}${spacer}${formattedNumber}`;
}
