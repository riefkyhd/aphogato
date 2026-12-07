export interface KwgtJsonPathHint {
  label: string;
  path: string;
  description: string;
}

export const KWGT_JSON_PATHS: readonly KwgtJsonPathHint[] = [
  {
    label: "Today's first shoot",
    path: "$.today_shoots[0].title",
    description: "Title of today's earliest shoot (empty when none today)",
  },
  {
    label: "Next shoot title",
    path: "$.next_shoot.title",
    description: "Upcoming shoot title when nothing is scheduled today",
  },
  {
    label: "Next shoot countdown",
    path: "$.next_shoot.countdown_label",
    description: "Countdown text such as Tomorrow or In 3d",
  },
  {
    label: "Active editing count",
    path: "$.counts.editing",
    description: "Total shoots currently in Editing stage",
  },
  {
    label: "Pending deliverables count",
    path: "$.counts.pending_deliverables",
    description: "Non-delivered shoots with unfinished Photo or Video deliverables",
  },
  {
    label: "Oldest editing project",
    path: "$.editing_queue[0].title",
    description: "Oldest shoot waiting in Editing or Review",
  },
  {
    label: "Pending services on oldest edit",
    path: "$.editing_queue[0].unfinished_labels",
    description: "Array of remaining service labels such as Video",
  },
] as const;

/**
 * Generates a ready-to-copy iOS Scriptable script for Aphogato Home Screen widgets.
 * Prompts for the Bearer token on first run and saves it inside iOS Keychain.
 */
export function buildScriptableWidgetCode(baseUrl: string): string {
  const cleanBaseUrl = baseUrl.replace(/\/+$/, "");

  return `// Aphogato Home Screen Widget for iOS Scriptable
// Token is stored securely in iOS Keychain on first run (never hardcoded here).

const BASE_URL = ${JSON.stringify(cleanBaseUrl)};
const API_URL = BASE_URL + "/api/widget/summary";
const KEYCHAIN_KEY = "aphogato_widget_token";
const CACHE_FILE = "aphogato-widget-cache.json";

const PALETTE = {
  bg: new Color("#0A0A0A"),
  surface: new Color("#141414"),
  border: new Color("#262626"),
  text: new Color("#FAFAFA"),
  muted: new Color("#A1A1AA"),
  amber: new Color("#F59E0B"),
  emerald: new Color("#34D399"),
};

async function promptForToken(messageText) {
  const alert = new Alert();
  alert.title = "Aphogato Widget Token";
  alert.message = messageText || "Paste your aph_wgt_ token from Settings -> Connections & Storage.";
  alert.addSecureTextField("aph_wgt_...", "");
  alert.addAction("Save Token");
  alert.addCancelAction("Cancel");
  const idx = await alert.presentAlert();
  if (idx === 0) {
    const entered = (alert.textFieldValue(0) || "").trim();
    if (entered) {
      Keychain.set(KEYCHAIN_KEY, entered);
      return entered;
    }
  }
  return null;
}

function readCache() {
  const fm = FileManager.local();
  const path = fm.joinPath(fm.documentsDirectory(), CACHE_FILE);
  if (!fm.fileExists(path)) return null;
  try {
    return JSON.parse(fm.readString(path));
  } catch (_) {
    return null;
  }
}

function writeCache(payload) {
  const fm = FileManager.local();
  const path = fm.joinPath(fm.documentsDirectory(), CACHE_FILE);
  fm.writeString(path, JSON.stringify({ payload, cached_at: new Date().toISOString() }));
}

async function loadSummary() {
  let token = Keychain.contains(KEYCHAIN_KEY) ? Keychain.get(KEYCHAIN_KEY) : null;

  if (!token && !config.runsInWidget) {
    token = await promptForToken();
  }

  if (!token) {
    return { status: "missing_token", payload: null, offline: false };
  }

  const req = new Request(API_URL);
  req.headers = {
    Authorization: "Bearer " + token,
    Accept: "application/json",
  };
  req.timeoutInterval = 10;

  try {
    const payload = await req.loadJSON();
    const statusCode = req.response ? req.response.statusCode : 0;
    if (statusCode === 401) {
      if (!config.runsInWidget) {
        const updated = await promptForToken("Your widget token expired or was revoked. Paste a new token:");
        if (updated) {
          return loadSummary();
        }
      }
      return { status: "unauthorized", payload: null, offline: false };
    }
    if (statusCode >= 200 && statusCode < 300 && payload && payload.counts) {
      writeCache(payload);
      return { status: "ok", payload, offline: false };
    }
  } catch (_) {
    // Fall back to cached snapshot below when offline or timed out
  }

  const cached = readCache();
  if (cached && cached.payload) {
    return {
      status: "ok",
      payload: cached.payload,
      offline: true,
      cachedAt: cached.cached_at,
    };
  }

  return { status: "offline_empty", payload: null, offline: true };
}

function addText(parent, value, size, color, opts) {
  const t = parent.addText(String(value));
  t.font = opts && opts.bold ? Font.semiboldSystemFont(size) : Font.regularSystemFont(size);
  if (opts && opts.mono) t.font = Font.mediumMonospacedSystemFont(size);
  t.textColor = color;
  if (opts && opts.maxLines) t.lineLimit = opts.maxLines;
  return t;
}

function renderStatusWidget(title, subtitle, url) {
  const widget = new ListWidget();
  widget.backgroundColor = PALETTE.bg;
  widget.setPadding(14, 14, 14, 14);
  widget.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  if (url) widget.url = url;
  addText(widget, "APHOGATO", 10, PALETTE.muted, { bold: true });
  widget.addSpacer(6);
  addText(widget, title, 13, PALETTE.amber, { bold: true, maxLines: 3 });
  if (subtitle) {
    widget.addSpacer(4);
    addText(widget, subtitle, 11, PALETTE.muted, { maxLines: 2 });
  }
  return widget;
}

function pickSpotlight(data) {
  if (data.today_shoots && data.today_shoots.length > 0) {
    const s = data.today_shoots[0];
    return {
      eyebrow: "TODAY" + (s.shoot_time ? " · " + s.shoot_time : ""),
      title: s.title,
      meta: s.client_name || s.location || "Scheduled today",
      isToday: true,
      url: s.url,
    };
  }
  if (data.next_shoot) {
    const s = data.next_shoot;
    return {
      eyebrow: s.countdown_label.toUpperCase(),
      title: s.title,
      meta: s.shoot_date + (s.shoot_time ? " · " + s.shoot_time : ""),
      isToday: false,
      url: s.url,
    };
  }
  return {
    eyebrow: "SCHEDULE",
    title: "No upcoming shoots",
    meta: "Open calendar to plan",
    isToday: false,
    url: data.links.schedule,
  };
}

function renderQueueRow(container, item) {
  const row = container.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();
  row.url = item.url;
  row.spacing = 6;

  const left = row.addStack();
  left.layoutVertically();
  addText(left, item.title, 11, PALETTE.text, { bold: true, maxLines: 1 });
  const dots = (item.services || [])
    .map((svc) => (svc.done ? "● " : "○ ") + svc.label)
    .join("  ");
  if (dots) {
    addText(left, dots, 9, item.is_overdue ? PALETTE.amber : PALETTE.muted, { maxLines: 1 });
  }

  row.addSpacer();
  const ageColor = item.is_overdue ? PALETTE.amber : PALETTE.muted;
  addText(row, item.aging_days + "d", 10, ageColor, { mono: true });
}

function renderWidget(result) {
  if (result.status === "missing_token") {
    return renderStatusWidget(
      "Open Scriptable to connect",
      "Run script once in Scriptable to save your Aphogato token.",
      BASE_URL + "/dashboard/settings"
    );
  }
  if (result.status === "unauthorized") {
    return renderStatusWidget(
      "Token expired — open Scriptable to update",
      "Generate a fresh token in Settings -> Connections & Storage.",
      BASE_URL + "/dashboard/settings"
    );
  }
  if (!result.payload) {
    return renderStatusWidget("Offline", "No cached studio data yet.", BASE_URL + "/dashboard");
  }

  const data = result.payload;
  const family = config.widgetFamily || "medium";
  const widget = new ListWidget();
  widget.backgroundColor = PALETTE.bg;
  widget.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  widget.setPadding(14, 14, 14, 14);

  const spotlight = pickSpotlight(data);
  const activeEditing = (data.counts.editing || 0) + (data.counts.review || 0);

  if (family === "small") {
    widget.url = data.links.timeline;
    addText(widget, spotlight.eyebrow, 10, spotlight.isToday ? PALETTE.amber : PALETTE.muted, { bold: true });
    widget.addSpacer(6);
    addText(widget, spotlight.title, 14, PALETTE.text, { bold: true, maxLines: 2 });
    widget.addSpacer(4);
    addText(widget, spotlight.meta, 11, PALETTE.muted, { maxLines: 1 });
    widget.addSpacer();
    const footer = widget.addStack();
    footer.layoutHorizontally();
    addText(footer, activeEditing + " editing", 11, activeEditing > 0 ? PALETTE.emerald : PALETTE.muted, { mono: true });
    if (result.offline) {
      footer.addSpacer();
      addText(footer, "Offline", 9, PALETTE.amber);
    }
    return widget;
  }

  if (family === "medium") {
    widget.url = data.links.timeline;
    const cols = widget.addStack();
    cols.layoutHorizontally();
    cols.spacing = 12;

    const leftCol = cols.addStack();
    leftCol.layoutVertically();
    leftCol.size = new Size(132, 0);
    addText(leftCol, spotlight.eyebrow, 10, spotlight.isToday ? PALETTE.amber : PALETTE.muted, { bold: true });
    leftCol.addSpacer(4);
    addText(leftCol, spotlight.title, 13, PALETTE.text, { bold: true, maxLines: 2 });
    leftCol.addSpacer(3);
    addText(leftCol, spotlight.meta, 10, PALETTE.muted, { maxLines: 1 });
    leftCol.addSpacer();
    const quoteLink = leftCol.addStack();
    quoteLink.backgroundColor = PALETTE.surface;
    quoteLink.borderColor = PALETTE.border;
    quoteLink.borderWidth = 1;
    quoteLink.cornerRadius = 4;
    quoteLink.setPadding(4, 8, 4, 8);
    quoteLink.url = data.links.new_quote;
    addText(quoteLink, "+ New Quote", 10, PALETTE.text, { bold: true });

    const rightCol = cols.addStack();
    rightCol.layoutVertically();
    rightCol.spacing = 6;
    const head = rightCol.addStack();
    head.layoutHorizontally();
    addText(head, "EDITING (" + activeEditing + ")", 10, PALETTE.muted, { bold: true });
    if (result.offline) {
      head.addSpacer();
      addText(head, "Offline", 9, PALETTE.amber);
    }
    const items = (data.editing_queue || []).slice(0, 3);
    if (items.length === 0) {
      addText(rightCol, "Queue clear", 11, PALETTE.emerald);
    } else {
      for (const item of items) renderQueueRow(rightCol, item);
    }
    return widget;
  }

  // Large widget
  widget.url = data.links.home;
  const header = widget.addStack();
  header.layoutHorizontally();
  addText(header, "APHOGATO", 10, PALETTE.muted, { bold: true });
  header.addSpacer();
  addText(
    header,
    result.offline ? "Offline snapshot" : activeEditing + " active edits",
    10,
    result.offline ? PALETTE.amber : PALETTE.muted
  );
  widget.addSpacer(8);

  const hero = widget.addStack();
  hero.layoutVertically();
  hero.backgroundColor = PALETTE.surface;
  hero.borderColor = PALETTE.border;
  hero.borderWidth = 1;
  hero.cornerRadius = 4;
  hero.setPadding(8, 10, 8, 10);
  hero.url = spotlight.url;
  addText(hero, spotlight.eyebrow, 10, spotlight.isToday ? PALETTE.amber : PALETTE.muted, { bold: true });
  hero.addSpacer(2);
  addText(hero, spotlight.title, 13, PALETTE.text, { bold: true, maxLines: 1 });
  addText(hero, spotlight.meta, 10, PALETTE.muted, { maxLines: 1 });

  widget.addSpacer(10);
  addText(widget, "EDITING QUEUE", 10, PALETTE.muted, { bold: true });
  widget.addSpacer(6);

  const largeItems = (data.editing_queue || []).slice(0, 5);
  if (largeItems.length === 0) {
    addText(widget, "All shoots delivered", 12, PALETTE.emerald);
  } else {
    for (let i = 0; i < largeItems.length; i += 1) {
      renderQueueRow(widget, largeItems[i]);
      if (i < largeItems.length - 1) widget.addSpacer(6);
    }
  }

  widget.addSpacer();
  const nav = widget.addStack();
  nav.layoutHorizontally();
  nav.spacing = 6;
  const quickLinks = [
    ["+ Quote", data.links.new_quote],
    ["Timeline", data.links.timeline],
    ["Schedule", data.links.schedule],
    ["Projects", data.links.projects],
  ];
  for (const [label, href] of quickLinks) {
    const pill = nav.addStack();
    pill.backgroundColor = PALETTE.surface;
    pill.borderColor = PALETTE.border;
    pill.borderWidth = 1;
    pill.cornerRadius = 4;
    pill.setPadding(4, 7, 4, 7);
    pill.url = href;
    addText(pill, label, 9, PALETTE.text, { bold: true });
  }
  return widget;
}

const outcome = await loadSummary();
const widget = renderWidget(outcome);
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentMedium();
}
Script.complete();
`;
}
