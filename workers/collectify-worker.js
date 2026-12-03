const BOT_RE = /bot|crawler|spider|facebookexternalhit|line-poker|whatsapp|telegram|slurp|preview/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHARE_TYPES = new Set(["room", "user", "post", "display"]);

const SUPABASE_URL = "https://dmgrgzysrzzgsajwqyrh.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRtZ3Jnenlzcnp6Z3NhandxeXJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQ2MTExODUsImV4cCI6MjA1MDE4NzE4NX0.UsoRjDcgPGmEqmYetdsvH9bk-Zj9-dFz7YuonnF2WT4";

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function rest(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
  });
  if (!res.ok) return [];
  return await res.json();
}

async function loadItem(id) {
  const sel = "id,title,image,content_name,description,release_date,price,merged_into";
  let rows = await rest(`official_items?id=eq.${id}&select=${sel}&limit=1`);
  let item = rows[0];
  if (item && item.merged_into) {
    rows = await rest(`official_items?id=eq.${item.merged_into}&select=${sel}&limit=1`);
    item = rows[0] ?? item;
  }
  return item;
}

function itemHtml(siteUrl, origin, item, isBot) {
  const pageUrl = `${siteUrl}/item/${item.id}`;
  const redirectUrl = `${origin}/item/${item.id}`;
  const series = item.content_name ? `${item.content_name}の` : "";
  const title = `${item.title}｜${item.content_name ?? "グッズ"} | Collectify`;
  const description =
    `${series}グッズ「${item.title}」。持っている人・交換できる人がわかる、推しグッズの図鑑アプリ Collectify。` +
    (item.release_date ? ` 発売日: ${item.release_date}。` : "");
  const image = item.image || `${siteUrl}/og-image.png`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: item.title,
    image: [image],
    description: item.description || description,
    ...(item.content_name ? { brand: { "@type": "Brand", name: item.content_name } } : {}),
    url: pageUrl,
  };
  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <link rel="canonical" href="${esc(pageUrl)}" />
  <meta property="og:type" content="product" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:image" content="${esc(image)}" />
  <meta property="og:url" content="${esc(pageUrl)}" />
  <meta property="og:site_name" content="Collectify" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${esc(image)}" />
  <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>
  ${isBot ? "" : `<meta http-equiv="refresh" content="0; url=${esc(redirectUrl)}" />`}
</head>
<body>
  <h1>${esc(item.title)}</h1>
  ${item.content_name ? `<p>${esc(item.content_name)}</p>` : ""}
  <p><a href="${esc(redirectUrl)}">Collectifyで見る</a></p>
</body>
</html>`;
}

async function ogHandler(url, ua, origin, siteUrl) {
  const type = url.searchParams.get("type") || "item";
  const id = url.searchParams.get("id") || "";
  const isBot = BOT_RE.test(ua);

  try {
    if (type === "item") {
      if (!UUID_RE.test(id)) {
        return new Response("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
      }
      const item = await loadItem(id);
      if (!item) {
        if (isBot) return new Response(null, { status: 404 });
        return new Response(null, { status: 302, headers: { location: `/item/${id}` } });
      }
      return new Response(itemHtml(siteUrl, origin, item, isBot), {
        status: 200,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "public, s-maxage=600, stale-while-revalidate=86400",
        },
      });
    }

    if (SHARE_TYPES.has(type) && id) {
      const upstream = await fetch(
        `${SUPABASE_URL}/functions/v1/og-image?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`,
        { headers: { "user-agent": ua } }
      );
      const body = await upstream.text();
      return new Response(body, {
        status: upstream.ok ? 200 : 502,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "public, s-maxage=600, stale-while-revalidate=86400",
        },
      });
    }

    return new Response("Bad request", { status: 400, headers: { "content-type": "text/plain; charset=utf-8" } });
  } catch {
    return new Response(null, { status: 302, headers: { location: "/" } });
  }
}

const PAGE = 1000;

async function fetchPage(from) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/official_items?select=id,created_at&merged_into=is.null&order=created_at.desc,id.asc&limit=${PAGE}&offset=${from}`,
    { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }
  );
  if (!res.ok) return [];
  return await res.json();
}

async function fetchItems() {
  const all = [];
  const CONCURRENCY = 8;
  for (let from = 0; from < 50000; from += PAGE * CONCURRENCY) {
    const batch = await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => fetchPage(from + i * PAGE)));
    let done = false;
    for (const rows of batch) {
      all.push(...rows);
      if (rows.length < PAGE) done = true;
    }
    if (done) break;
  }
  return all;
}

async function sitemapHandler(siteUrl) {
  const items = await fetchItems().catch(() => []);

  const urls = [
    { loc: `${siteUrl}/`, priority: "1.0", lastmod: undefined },
    { loc: `${siteUrl}/login`, priority: "0.6", lastmod: undefined },
    { loc: `${siteUrl}/how-to-use`, priority: "0.5", lastmod: undefined },
    ...items.map((i) => ({ loc: `${siteUrl}/item/${i.id}`, priority: "0.7", lastmod: i.created_at?.slice(0, 10) })),
  ];

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls
      .map(
        (u) =>
          `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}<priority>${u.priority}</priority></url>`
      )
      .join("\n") +
    `\n</urlset>\n`;

  return new Response(xml, {
    status: 200,
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, s-maxage=600, stale-while-revalidate=86400",
    },
  });
}

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=(), payment=(self)",
};

function withSecurityHeaders(res) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

function applyPathCacheHeaders(pathname, res) {
  const headers = new Headers(res.headers);
  if (pathname === "/sw.js") {
    headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
    headers.set("Service-Worker-Allowed", "/");
  } else if (pathname === "/manifest.webmanifest") {
    headers.set("Content-Type", "application/manifest+json");
    headers.set("Cache-Control", "public, max-age=3600");
  } else if (pathname === "/offline.html") {
    headers.set("Cache-Control", "no-cache");
  }
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const ua = request.headers.get("user-agent") || "";
    const origin = `${url.protocol}//${url.host}`;
    const siteUrl = (env.SITE_URL || "https://collectify.jp").replace(/\/+$/, "");

    if (pathname === "/sitemap.xml" || pathname === "/api/sitemap") {
      return withSecurityHeaders(await sitemapHandler(siteUrl));
    }

    if (pathname === "/api/og") {
      return withSecurityHeaders(await ogHandler(url, ua, origin, siteUrl));
    }

    const m = pathname.match(/^\/(item|user|room|post)\/([^/]+)$/);
    if (m && BOT_RE.test(ua)) {
      const ogUrl = new URL(url);
      ogUrl.searchParams.set("type", m[1]);
      ogUrl.searchParams.set("id", m[2]);
      return withSecurityHeaders(await ogHandler(ogUrl, ua, origin, siteUrl));
    }

    const assetResponse = await env.ASSETS.fetch(request);
    return withSecurityHeaders(applyPathCacheHeaders(pathname, assetResponse));
  },
};
