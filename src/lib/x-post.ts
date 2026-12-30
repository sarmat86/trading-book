/** Reads public posts from X through its free oEmbed endpoint (no key needed). */

export type XLink = { postId: string; url: string };
export type XPost = {
  url: string;
  author: string;
  handle: string;
  postedOn: string | null;
  text: string;
  /** X's embed data cuts long posts and leaves images out; the form says so. */
  truncated: boolean;
  hasMedia: boolean;
};

export class XPostError extends Error {}

const HOSTS = new Set(["x.com", "twitter.com"]);

/** Finds the post in a link such as https://x.com/name/status/123?s=20. */
export function parseXUrl(raw: string): XLink | null {
  const text = raw.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (!HOSTS.has(url.hostname.replace(/^(www|mobile|m)\./, ""))) return null;
  const m = /^\/(?:i\/web|(\w{1,20}))\/status(?:es)?\/(\d{1,25})(?:\/|$)/.exec(url.pathname);
  if (!m) return null;
  return { postId: m[2], url: `https://x.com/${m[1] ?? "i"}/status/${m[2]}` };
}

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

/** "March 21, 2006" → "2006-03-21". */
function parseEnglishDate(text: string): string | null {
  const m = /^(\w+) (\d{1,2}), (\d{4})$/.exec(text.trim());
  const month = m ? MONTHS.indexOf(m[1].toLowerCase()) + 1 : 0;
  return m && month ? `${m[3]}-${String(month).padStart(2, "0")}-${m[2].padStart(2, "0")}` : null;
}

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", ndash: "–", hellip: "…",
};

function decodeEntities(text: string) {
  return text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (whole, hex, dec, name) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? whole;
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

const htmlToText = (html: string) =>
  decodeEntities(html.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, ""));

/** Turns the oEmbed answer into plain text. The HTML itself is never shown. */
export function parseOembed(data: unknown, link: XLink): XPost {
  const { html, author_name: author, author_url: authorUrl } = (data ?? {}) as Record<string, unknown>;
  const body = typeof html === "string" ? /<p[^>]*>([\s\S]*?)<\/p>/i.exec(html) : null;
  if (!body) throw new XPostError("X zwrócił odpowiedź, której nie umiem odczytać. Wklej treść ręcznie.");
  const raw = htmlToText(body[1]);
  const text = raw.replace(/\s*pic\.(?:twitter|x)\.com\/\w+/g, "").trim();
  const dates = [...(html as string).matchAll(/<a[^>]*>([^<]*)<\/a>/gi)];
  const handle = typeof authorUrl === "string" ? (/\/(\w+)\/?$/.exec(authorUrl)?.[1] ?? "") : "";
  return {
    url: handle ? `https://x.com/${handle}/status/${link.postId}` : link.url,
    author: typeof author === "string" ? author : "",
    handle,
    postedOn: parseEnglishDate(htmlToText(dates.at(-1)?.[1] ?? "")),
    text,
    truncated: /…(?:\s*https:\/\/t\.co\/\w+)?$/.test(text),
    hasMedia: text !== raw.trim(),
  };
}

const ENDPOINT = "https://publish.x.com/oembed";

export async function fetchXPost(link: XLink): Promise<XPost> {
  const query = new URLSearchParams({ url: link.url, omit_script: "true", dnt: "true", hide_thread: "true", lang: "en" });
  const unreachable = "Nie udało się połączyć z X. Spróbuj ponownie albo wklej treść ręcznie.";
  let res: Response;
  let data: unknown;
  try {
    res = await fetch(`${ENDPOINT}?${query}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (res.ok) data = await res.json();
  } catch {
    throw new XPostError(unreachable);
  }
  if (res.status === 404) throw new XPostError("Nie ma takiego wpisu. Mógł zostać usunięty.");
  if (res.status === 403) throw new XPostError("X nie udostępnia tego wpisu (np. konto jest prywatne). Wklej treść ręcznie.");
  if (!res.ok) throw new XPostError(unreachable);
  return parseOembed(data, link);
}
