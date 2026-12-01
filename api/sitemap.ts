/**
 * 検索エンジン向けサイトマップ。sitemap index 方式で分割する（子ファイルはそれぞれ 50,000 URL 未満）。
 *
 *  - /sitemap.xml               : index。/sitemap-pages.xml と /sitemap-items-N.xml (・あれば /sitemap-characters-N.xml) を列挙
 *  - /sitemap-pages.xml         : 固有 canonical を返す静的ページ（ログイン画面は除く）
 *  - /sitemap-items-N.xml       : 公開グッズ（merged_into が null の official_items）。1 ファイル最大 CHUNK 件
 *  - /sitemap-characters-N.xml  : キャラページ(/character/:tagId)。1 ファイル最大 CHUNK 件
 *
 * グッズは日々増え続け（6万件超）、単一ファイルの50,000件上限をすでに超えているため、
 * 件数に応じて子ファイルの数を動かす（vercel.json の rewrites で ?part=... につなぎ、公開URLにクエリは出さない）。
 */

const SUPABASE_URL = "https://dmgrgzysrzzgsajwqyrh.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRtZ3Jnenlzcnp6Z3NhandxeXJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQ2MTExODUsImV4cCI6MjA1MDE4NzE4NX0.UsoRjDcgPGmEqmYetdsvH9bk-Zj9-dFz7YuonnF2WT4";

const PAGE = 1000;
/** 子ファイル1つあたりの上限。Googleの50,000件上限より十分少なくして、データが増える間の余裕を持たせる */
const CHUNK = 45000;

// カノニカルドメイン固定。vercel.app から直接このエンドポイントを叩かれても、
// サイトマップの <loc> は常に collectify.jp を指す（重複コンテンツ回避）。
const SITE_URL = (process.env.SITE_URL || process.env.VITE_SITE_URL || "https://collectify.jp").replace(/\/+$/, "");

/** 固有 canonical を返す静的ページだけを載せる（ログイン画面 /login は除く） */
const STATIC_PAGES = [
  "/",
  "/how-to-use",
  "/privacy",
  "/terms",
  "/tokushoho",
  "/goods-apps",
  "/trade-guide",
  "/types/can-badge",
  "/types/acrylic-stand",
  "/types/trading-card",
  "/types/plush",
];

type Row = { id: string; created_at: string };

async function restHeaders(): Promise<Record<string, string>> {
  return { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };
}

/** PostgRESTのRangeヘッダで、行を1件も読まずに正確な件数だけ取る */
async function fetchCount(table: string, filter: string): Promise<number> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=id&${filter}`, {
    headers: { ...(await restHeaders()), Prefer: "count=exact", "Range-Unit": "items", Range: "0-0" },
  });
  const range = res.headers.get("content-range"); // 例: "0-0/64128"
  const total = range?.split("/")[1];
  return total ? Number(total) : 0;
}

async function fetchItemsPage(from: number): Promise<Row[]> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/official_items?select=id,created_at&merged_into=is.null&order=id.asc&limit=${PAGE}&offset=${from}`,
    { headers: await restHeaders() }
  );
  if (!res.ok) return [];
  return (await res.json()) as Row[];
}

async function fetchCharactersPage(from: number): Promise<Row[]> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/tags?select=id,created_at&category=eq.character&status=eq.approved&order=id.asc&limit=${PAGE}&offset=${from}`,
    { headers: await restHeaders() }
  );
  if (!res.ok) return [];
  return (await res.json()) as Row[];
}

/**
 * 子サイトマップ1つ分（最大 limit 件）を offset から読む。
 * 数万件を1000件ずつ順番に読むと関数の制限時間を超えるので、複数ページを並列で読む。
 */
async function fetchRange(fetchPage: (from: number) => Promise<Row[]>, offset: number, limit: number): Promise<Row[]> {
  const all: Row[] = [];
  const CONCURRENCY = 8;
  for (let from = offset; from < offset + limit && all.length < limit; from += PAGE * CONCURRENCY) {
    const want = Math.min(CONCURRENCY, Math.ceil((offset + limit - from) / PAGE));
    const batch = await Promise.all(Array.from({ length: want }, (_, i) => fetchPage(from + i * PAGE)));
    let done = false;
    for (const rows of batch) {
      all.push(...rows);
      if (rows.length < PAGE) {
        done = true;
        break;
      }
    }
    if (done) break;
  }
  return all.slice(0, limit);
}

function urlsetXml(urls: { loc: string; priority: string; lastmod?: string }[]): string {
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls
      .map(
        (u) =>
          `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}<priority>${u.priority}</priority></url>`
      )
      .join("\n") +
    `\n</urlset>\n`
  );
}

function sitemapIndexXml(locs: string[]): string {
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    locs.map((loc) => `  <sitemap><loc>${loc}</loc></sitemap>`).join("\n") +
    `\n</sitemapindex>\n`
  );
}

function sendXml(res: any, xml: string) {
  res.statusCode = 200;
  res.setHeader("content-type", "application/xml; charset=utf-8");
  res.setHeader("cache-control", "public, s-maxage=600, stale-while-revalidate=86400");
  res.end(xml);
}

export default async function handler(req: any, res: any) {
  try {
    const url = new URL(req.url, "https://placeholder.local");
    const part = url.searchParams.get("part");

    if (!part) {
      const [itemCount, charCount] = await Promise.all([
        fetchCount("official_items", "merged_into=is.null").catch(() => 0),
        fetchCount("tags", "category=eq.character&status=eq.approved").catch(() => 0),
      ]);
      const itemFiles = Math.max(1, Math.ceil(itemCount / CHUNK));
      const charFiles = charCount > 0 ? Math.ceil(charCount / CHUNK) : 0;
      const locs = [
        `${SITE_URL}/sitemap-pages.xml`,
        ...Array.from({ length: itemFiles }, (_, i) => `${SITE_URL}/sitemap-items-${i}.xml`),
        ...Array.from({ length: charFiles }, (_, i) => `${SITE_URL}/sitemap-characters-${i}.xml`),
      ];
      sendXml(res, sitemapIndexXml(locs));
      return;
    }

    if (part === "pages") {
      sendXml(
        res,
        urlsetXml(STATIC_PAGES.map((p) => ({ loc: `${SITE_URL}${p}`, priority: p === "/" ? "1.0" : "0.5" })))
      );
      return;
    }

    const itemsMatch = /^items-(\d+)$/.exec(part);
    if (itemsMatch) {
      const page = Number(itemsMatch[1]);
      const rows = await fetchRange(fetchItemsPage, page * CHUNK, CHUNK).catch(() => []);
      sendXml(
        res,
        urlsetXml(rows.map((r) => ({ loc: `${SITE_URL}/item/${r.id}`, priority: "0.7", lastmod: r.created_at?.slice(0, 10) })))
      );
      return;
    }

    const charsMatch = /^characters-(\d+)$/.exec(part);
    if (charsMatch) {
      const page = Number(charsMatch[1]);
      const rows = await fetchRange(fetchCharactersPage, page * CHUNK, CHUNK).catch(() => []);
      sendXml(
        res,
        urlsetXml(
          rows.map((r) => ({ loc: `${SITE_URL}/character/${r.id}`, priority: "0.5", lastmod: r.created_at?.slice(0, 10) }))
        )
      );
      return;
    }

    res.statusCode = 404;
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.end("Not found");
  } catch {
    res.statusCode = 500;
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.end("error");
  }
}
