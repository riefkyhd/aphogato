export type ProtectedPrivacyRouteConfig = {
  prefix: string;
  titleId: string;
  title: string;
  description: string;
  unlockTitle: string;
  unlockDescription: string;
  /** When true, immediately prompt with PinModal instead of the locked card. */
  autoOpenModal: boolean;
};

export const PROTECTED_PRIVACY_ROUTES: readonly ProtectedPrivacyRouteConfig[] = [
  {
    prefix: "/dashboard/finance",
    titleId: "finance-lock-title",
    title: "Finance locked",
    description: "Enter your privacy PIN to view amounts and manage finance.",
    unlockTitle: "Unlock finance",
    unlockDescription:
      "Enter your privacy PIN to view finance and perform sensitive actions.",
    autoOpenModal: false,
  },
  {
    prefix: "/dashboard/quotations",
    titleId: "quotation-lock-title",
    title: "Quotation locked",
    description: "Enter your privacy PIN to view and manage quotations.",
    unlockTitle: "Unlock quotations",
    unlockDescription: "Enter your privacy PIN to view and manage quotations.",
    autoOpenModal: true,
  },
  {
    prefix: "/dashboard/invoices",
    titleId: "invoice-lock-title",
    title: "Invoice locked",
    description: "Enter your privacy PIN to view and export invoices.",
    unlockTitle: "Unlock invoices",
    unlockDescription: "Enter your privacy PIN to view and export invoices.",
    autoOpenModal: true,
  },
];

export function matchProtectedPrivacyRoute(
  pathname: string | null | undefined
): ProtectedPrivacyRouteConfig | null {
  if (!pathname) return null;
  for (const route of PROTECTED_PRIVACY_ROUTES) {
    if (pathname === route.prefix || pathname.startsWith(`${route.prefix}/`)) {
      return route;
    }
  }
  return null;
}
