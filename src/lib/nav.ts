const PROJECT_DETAIL_PATTERN = /^\/dashboard\/[0-9a-f-]{36}$/i;

export type MobilePrimaryTabId =
  | "home"
  | "quotes"
  | "schedule"
  | "projects"
  | "more";

export type BreadcrumbSegment = {
  label: string;
  href?: string;
};

export type MobileTopbarContext = {
  isDetail: boolean;
  title: string;
  backHref?: string;
};

export function homeIsActive(pathname: string): boolean {
  return pathname === "/dashboard";
}

export function galleriesIsActive(pathname: string): boolean {
  if (
    pathname === "/dashboard/galleries" ||
    pathname.startsWith("/dashboard/galleries/")
  ) {
    return true;
  }
  if (
    pathname === "/dashboard/board" ||
    pathname.startsWith("/dashboard/board/")
  ) {
    return true;
  }
  if (
    pathname === "/dashboard/new" ||
    pathname.startsWith("/dashboard/new/")
  ) {
    return true;
  }
  return PROJECT_DETAIL_PATTERN.test(pathname);
}

export function projectsIsActive(pathname: string): boolean {
  return galleriesIsActive(pathname);
}

export function calendarIsActive(pathname: string): boolean {
  return (
    pathname === "/dashboard/calendar" ||
    pathname.startsWith("/dashboard/calendar/")
  );
}

export function clientsIsActive(pathname: string): boolean {
  return (
    pathname === "/dashboard/clients" ||
    pathname.startsWith("/dashboard/clients/")
  );
}

export function quotationsIsActive(pathname: string): boolean {
  return (
    pathname === "/dashboard/quotations" ||
    pathname.startsWith("/dashboard/quotations/")
  );
}

export function invoicesIsActive(pathname: string): boolean {
  return (
    pathname === "/dashboard/invoices" ||
    pathname.startsWith("/dashboard/invoices/")
  );
}

export function pricingIsActive(pathname: string): boolean {
  return (
    pathname === "/dashboard/pricing" ||
    pathname.startsWith("/dashboard/pricing/")
  );
}

export function quotesIsActive(pathname: string): boolean {
  return (
    quotationsIsActive(pathname) ||
    invoicesIsActive(pathname) ||
    pricingIsActive(pathname)
  );
}

export function financeIsActive(pathname: string): boolean {
  return (
    pathname === "/dashboard/finance" ||
    pathname.startsWith("/dashboard/finance/")
  );
}

export function settingsIsActive(pathname: string): boolean {
  return (
    pathname === "/dashboard/settings" ||
    pathname.startsWith("/dashboard/settings/")
  );
}

export function navIsActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") {
    return homeIsActive(pathname);
  }
  if (href === "/dashboard/galleries") {
    return galleriesIsActive(pathname);
  }
  if (href === "/dashboard/calendar") {
    return calendarIsActive(pathname);
  }
  if (href === "/dashboard/clients") {
    return clientsIsActive(pathname);
  }
  if (href === "/dashboard/quotations") {
    return quotationsIsActive(pathname);
  }
  if (href === "/dashboard/invoices") {
    return invoicesIsActive(pathname);
  }
  if (href === "/dashboard/pricing") {
    return pricingIsActive(pathname);
  }
  if (href === "/dashboard/finance") {
    return financeIsActive(pathname);
  }
  if (href === "/dashboard/settings") {
    return settingsIsActive(pathname);
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function mobileTabIsActive(
  pathname: string,
  tabId: MobilePrimaryTabId
): boolean {
  switch (tabId) {
    case "home":
      return homeIsActive(pathname);
    case "quotes":
      return quotationsIsActive(pathname);
    case "schedule":
      return calendarIsActive(pathname);
    case "projects":
      return galleriesIsActive(pathname);
    case "more":
      return (
        invoicesIsActive(pathname) ||
        pricingIsActive(pathname) ||
        clientsIsActive(pathname) ||
        financeIsActive(pathname) ||
        settingsIsActive(pathname)
      );
  }
}

export function getDashboardBreadcrumbs(
  pathname: string,
  overrides?: { title?: string }
): BreadcrumbSegment[] {
  if (homeIsActive(pathname)) {
    return [{ label: "Home" }];
  }

  if (
    pathname === "/dashboard/galleries/new" ||
    pathname === "/dashboard/new"
  ) {
    return [
      { label: "Home", href: "/dashboard" },
      { label: "Projects", href: "/dashboard/galleries" },
      { label: "New Project" },
    ];
  }

  if (PROJECT_DETAIL_PATTERN.test(pathname)) {
    return [
      { label: "Home", href: "/dashboard" },
      { label: "Projects", href: "/dashboard/galleries" },
      { label: overrides?.title?.trim() || "Project" },
    ];
  }

  if (galleriesIsActive(pathname)) {
    return [
      { label: "Home", href: "/dashboard" },
      { label: "Projects" },
    ];
  }

  if (calendarIsActive(pathname)) {
    return [
      { label: "Home", href: "/dashboard" },
      { label: "Schedule" },
    ];
  }

  if (clientsIsActive(pathname)) {
    return [
      { label: "Home", href: "/dashboard" },
      { label: "Clients" },
    ];
  }

  if (quotationsIsActive(pathname)) {
    return [
      { label: "Home", href: "/dashboard" },
      { label: "Sales & Billing" },
      { label: "Quotations" },
    ];
  }

  if (invoicesIsActive(pathname)) {
    return [
      { label: "Home", href: "/dashboard" },
      { label: "Sales & Billing" },
      { label: "Invoices" },
    ];
  }

  if (pricingIsActive(pathname)) {
    return [
      { label: "Home", href: "/dashboard" },
      { label: "Sales & Billing" },
      { label: "Pricing" },
    ];
  }

  if (financeIsActive(pathname)) {
    return [
      { label: "Home", href: "/dashboard" },
      { label: "Finance" },
    ];
  }

  if (pathname.startsWith("/dashboard/settings/domain-verification")) {
    return [
      { label: "Home", href: "/dashboard" },
      { label: "Settings", href: "/dashboard/settings" },
      { label: "Domain Verification" },
    ];
  }

  if (settingsIsActive(pathname)) {
    return [
      { label: "Home", href: "/dashboard" },
      { label: "Settings" },
    ];
  }

  return [{ label: "Home", href: "/dashboard" }];
}

export function getMobileTopbarContext(
  pathname: string,
  overrides?: { title?: string; backHref?: string }
): MobileTopbarContext {
  if (PROJECT_DETAIL_PATTERN.test(pathname)) {
    return {
      isDetail: true,
      title: overrides?.title?.trim() || "Project",
      backHref: overrides?.backHref || "/dashboard/galleries",
    };
  }

  if (
    pathname === "/dashboard/galleries/new" ||
    pathname === "/dashboard/new"
  ) {
    return {
      isDetail: true,
      title: overrides?.title?.trim() || "New Project",
      backHref: overrides?.backHref || "/dashboard/galleries",
    };
  }

  if (pathname.startsWith("/dashboard/settings/domain-verification")) {
    return {
      isDetail: true,
      title: overrides?.title?.trim() || "Domain Verification",
      backHref: overrides?.backHref || "/dashboard/settings",
    };
  }

  if (homeIsActive(pathname)) return { isDetail: false, title: "Home" };
  if (galleriesIsActive(pathname)) return { isDetail: false, title: "Projects" };
  if (calendarIsActive(pathname)) return { isDetail: false, title: "Schedule" };
  if (clientsIsActive(pathname)) return { isDetail: false, title: "Clients" };
  if (quotationsIsActive(pathname)) return { isDetail: false, title: "Quotations" };
  if (invoicesIsActive(pathname)) return { isDetail: false, title: "Invoices" };
  if (pricingIsActive(pathname)) return { isDetail: false, title: "Pricing" };
  if (financeIsActive(pathname)) return { isDetail: false, title: "Finance" };
  if (settingsIsActive(pathname)) return { isDetail: false, title: "Settings" };

  return { isDetail: false, title: "Aphogato" };
}
