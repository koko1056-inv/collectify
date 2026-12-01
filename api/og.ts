/**
 * SNS・検索エンジン向けのリンクプレビュー(OGP)と、ボット向けの静的HTMLを返す Vercel Function。
 *
 * なぜ Supabase の Edge Function ではなくここで返すのか:
 *  Supabase の既定ドメインは HTML を `text/plain` に書き換えて返すため、
 *  X や LINE はメタタグを読めず、人がURLを開いてもHTMLのソースが表示されていた。
 *  Vercel 側なら本来の `text/html` で返せる。
 *
 *  - type=item      : グッズ。公開済みの official_items を直接読んで描く
 *  - type=character : キャラページ(/character/:tagId)。グッズ一覧の簡易スケルトン
 *  - type=how-to-use / privacy / terms / tokushoho : 固有の title・description・canonical を持つ静的ページ
 *  - type=notfound  : アプリに存在しないパス（ボット向けに404を返す）
 *  - それ以外       : 既存の Edge Function(og-image) が組み立てたHTMLを、正しい Content-Type で中継する
 *
 * 人間のアクセスは本来のページへ送り返す（static な type は元々そのパスがSPAとして表示されるので中継しない）。
 * クローラーにはメタタグ入りのHTMLをそのまま返す。
 */

const SUPABASE_URL = "https://dmgrgzysrzzgsajwqyrh.supabase.co";
// 公開用の anon キー（フロントに埋め込まれているものと同じ。RLS で公開された行だけ読める）
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRtZ3Jnenlzcnp6Z3NhandxeXJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQ2MTExODUsImV4cCI6MjA1MDE4NzE4NX0.UsoRjDcgPGmEqmYetdsvH9bk-Zj9-dFz7YuonnF2WT4";

/**
 * SEO上のカノニカルURL。vercel.app やプレビューから見てもここに固定することで、
 * 同じページが複数ドメインで評価される重複コンテンツを避ける。
 * 人間を返す先（リダイレクト）は `originOf()` の方で、今アクセスしているドメインをそのまま使う。
 */
const SITE_URL = (process.env.SITE_URL || process.env.VITE_SITE_URL || "https://collectify.jp").replace(/\/+$/, "");

const BOT_RE = /bot|crawler|spider|facebookexternalhit|line-poker|whatsapp|telegram|slurp|preview/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHARE_TYPES = new Set(["room", "user", "post", "display"]);

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function rest(path: string): Promise<any[]> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
  });
  if (!res.ok) return [];
  return (await res.json()) as any[];
}

function originOf(req: any): string {
  const host = (req.headers["x-forwarded-host"] as string) || (req.headers.host as string) || "collectify-main.vercel.app";
  const proto = (req.headers["x-forwarded-proto"] as string) || "https";
  return `${proto.split(",")[0]}://${host.split(",")[0]}`;
}

function characterPath(tagId: string): string {
  return `/character/${encodeURIComponent(tagId)}`;
}

function contentCatalogPath(content: string): string {
  return `/search?content=${encodeURIComponent(content)}`;
}

function htmlHead(opts: { title: string; description: string; canonical: string; jsonLd?: unknown }): string {
  return `<meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(opts.title)}</title>
  <meta name="description" content="${esc(opts.description)}" />
  <link rel="canonical" href="${esc(opts.canonical)}" />
  <meta property="og:title" content="${esc(opts.title)}" />
  <meta property="og:description" content="${esc(opts.description)}" />
  <meta property="og:url" content="${esc(opts.canonical)}" />
  <meta property="og:site_name" content="Collectify" />
  ${opts.jsonLd ? `<script type="application/ld+json">${JSON.stringify(opts.jsonLd).replace(/</g, "\\u003c")}</script>` : ""}`;
}

// ───────────────────────────── グッズ（type=item） ─────────────────────────────

async function loadItem(id: string) {
  const sel =
    "id,title,image,content_name,description,release_date,price,merged_into,item_tags(tags(id,name,category))";
  let rows = await rest(`official_items?id=eq.${id}&select=${sel}&limit=1`);
  let item = rows[0];
  // 重複として統合されたグッズは、統合先のページを案内する
  if (item?.merged_into) {
    rows = await rest(`official_items?id=eq.${item.merged_into}&select=${sel}&limit=1`);
    item = rows[0] ?? item;
  }
  return item as
    | {
        id: string;
        title: string;
        image: string | null;
        content_name: string | null;
        description: string | null;
        release_date: string | null;
        price: string | null;
        item_tags?: { tags: { id: string; name: string; category: string | null } | null }[] | null;
      }
    | undefined;
}

function itemHtml(origin: string, item: NonNullable<Awaited<ReturnType<typeof loadItem>>>, isBot: boolean) {
  // canonical / og:url はカノニカルドメイン固定。人間へのリダイレクトは今のドメイン（origin）のまま。
  const pageUrl = `${SITE_URL}/item/${item.id}`;
  const redirectUrl = `${origin}/item/${item.id}`;
  const series = item.content_name ? `${item.content_name}の` : "";
  const title = `${item.title}｜${item.content_name ?? "グッズ"} | Collectify`;
  const description =
    `${series}グッズ「${item.title}」。持っている人・交換できる人がわかる、推しグッズの図鑑アプリ Collectify。` +
    (item.release_date ? ` 発売日: ${item.release_date}。` : "");
  const image = item.image || `${SITE_URL}/og-image.png`;
  const characterTags = (item.item_tags ?? [])
    .map((r) => r.tags)
    .filter((t): t is { id: string; name: string; category: string | null } => !!t && t.category === "character");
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
  ${htmlHead({ title, description, canonical: pageUrl, jsonLd })}
  <meta property="og:type" content="product" />
  <meta property="og:image" content="${esc(image)}" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${esc(image)}" />
  ${isBot ? "" : `<meta http-equiv="refresh" content="0; url=${esc(redirectUrl)}" />`}
</head>
<body>
  <h1>${esc(item.title)}</h1>
  ${item.content_name ? `<p><a href="${esc(SITE_URL + contentCatalogPath(item.content_name))}">${esc(item.content_name)}の他のグッズ</a></p>` : ""}
  ${item.description ? `<p>${esc(item.description)}</p>` : ""}
  ${
    characterTags.length > 0
      ? `<ul>${characterTags
          .map((t) => `<li><a href="${esc(SITE_URL + characterPath(t.id))}">${esc(t.name)}のグッズ一覧</a></li>`)
          .join("")}</ul>`
      : ""
  }
  <p><a href="${esc(redirectUrl)}">Collectifyで見る</a></p>
</body>
</html>`;
}

// ───────────────────────────── キャラページ（type=character） ─────────────────────────────

async function loadCharacter(id: string) {
  const rows = await rest(`tags?id=eq.${id}&select=id,name,category,status,content_id,content_names(name)`);
  const tag = rows[0];
  if (!tag || tag.category !== "character") return undefined;
  const content = tag.content_names as { name?: string | null } | null | undefined;
  return { id: tag.id as string, name: tag.name as string, contentName: content?.name ?? null };
}

async function loadCharacterItems(tagId: string) {
  const rows = await rest(
    `item_tags?tag_id=eq.${tagId}&select=official_items(id,title,image,merged_into)&limit=40`
  );
  const items = rows
    .map((r) => r.official_items as { id: string; title: string; image: string | null; merged_into: string | null } | null)
    .filter((i): i is { id: string; title: string; image: string | null; merged_into: string | null } => !!i && !i.merged_into);
  return items.slice(0, 20);
}

function characterHtml(
  character: NonNullable<Awaited<ReturnType<typeof loadCharacter>>>,
  items: { id: string; title: string }[],
  origin: string,
  isBot: boolean
) {
  const pageUrl = `${SITE_URL}${characterPath(character.id)}`;
  const redirectUrl = `${origin}${characterPath(character.id)}`;
  const content = character.contentName ? `${character.contentName}の` : "";
  const title = `${character.name}のグッズ一覧｜${character.contentName ?? "キャラクター"} | Collectify`;
  const description = `${content}「${character.name}」のグッズ一覧。持っている人・交換できる人がわかる、推しグッズの図鑑アプリ Collectify。`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    url: pageUrl,
    ...(items.length > 0
      ? {
          mainEntity: {
            "@type": "ItemList",
            itemListElement: items.map((it, i) => ({
              "@type": "ListItem",
              position: i + 1,
              url: `${SITE_URL}/item/${it.id}`,
              name: it.title,
            })),
          },
        }
      : {}),
  };
  return `<!DOCTYPE html>
<html lang="ja">
<head>
  ${htmlHead({ title, description, canonical: pageUrl, jsonLd })}
  <meta property="og:type" content="website" />
  <meta property="og:image" content="${esc(SITE_URL + "/og-image.png")}" />
  ${isBot ? "" : `<meta http-equiv="refresh" content="0; url=${esc(redirectUrl)}" />`}
</head>
<body>
  <h1>${esc(character.name)}</h1>
  ${character.contentName ? `<p><a href="${esc(SITE_URL + contentCatalogPath(character.contentName))}">${esc(character.contentName)}</a></p>` : ""}
  ${
    items.length > 0
      ? `<ul>${items.map((it) => `<li><a href="${esc(SITE_URL + "/item/" + it.id)}">${esc(it.title)}</a></li>`).join("")}</ul>`
      : ""
  }
  <p><a href="${esc(redirectUrl)}">Collectifyで見る</a></p>
</body>
</html>`;
}

// ───────────────────────────── 固有 canonical を返す静的ページ ─────────────────────────────

const DOC_PAGES: Record<string, { path: string; title: string; description: string; heading: string; body: string }> = {
  "how-to-use": {
    path: "/how-to-use",
    title: "使い方 | Collectify",
    description:
      "推しグッズの図鑑アプリ Collectify の使い方。グッズを登録して眺め、コンプを目指し、推しの部屋をつくり、ダブったグッズは交換に出し、みんなと交流する流れを紹介します。",
    heading: "Collectifyの使い方",
    body: "グッズの登録 → コレクションを眺める → シリーズのコンプを目指す → 推しの部屋をつくる → ダブったグッズを交換する → みんなの投稿を見る、という流れで楽しめます。",
  },
  privacy: {
    path: "/privacy",
    title: "プライバシーポリシー | Collectify",
    description:
      "Collectify のプライバシーポリシー。取得する情報、利用目的、第三者への提供、保存期間、ユーザーの権利について説明します。",
    heading: "プライバシーポリシー",
    body: "Collectify で取り扱うユーザーの個人情報について、個人情報保護法をはじめとする各国の法令に従って定めたプライバシーポリシーです。詳しい内容はアプリ内でご確認いただけます。",
  },
  terms: {
    path: "/terms",
    title: "利用規約 | Collectify",
    description:
      "Collectify の利用規約。サービス内容、禁止事項、グッズ交換、ポイント・有料プランの利用条件などを定めています。",
    heading: "利用規約",
    body: "推し活グッズの管理・交換アプリ「Collectify」の利用条件を定めた規約です。詳しい内容はアプリ内でご確認いただけます。",
  },
  tokushoho: {
    path: "/tokushoho",
    title: "特定商取引法に基づく表記 | Collectify",
    description: "Collectify のポイント購入・有料プランについての、特定商取引法に基づく表記です。",
    heading: "特定商取引法に基づく表記",
    body: "ポイントの購入・有料プランの販売条件（価格、お支払い方法、返品・キャンセルなど）についての表記です。詳しい内容はアプリ内でご確認いただけます。",
  },
};

function docHtml(doc: (typeof DOC_PAGES)[string]): string {
  const pageUrl = `${SITE_URL}${doc.path}`;
  return `<!DOCTYPE html>
<html lang="ja">
<head>
  ${htmlHead({ title: doc.title, description: doc.description, canonical: pageUrl })}
  <meta property="og:type" content="website" />
</head>
<body>
  <h1>${esc(doc.heading)}</h1>
  <p>${esc(doc.body)}</p>
  <p><a href="${esc(SITE_URL + "/")}">Collectify トップへ</a></p>
</body>
</html>`;
}

// ───────────────────────────── 存在しないパス（type=notfound） ─────────────────────────────

function notFoundHtml(): string {
  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <title>ページが見つかりません | Collectify</title>
  <meta name="robots" content="noindex" />
</head>
<body>
  <h1>ページが見つかりません</h1>
  <p><a href="${esc(SITE_URL + "/")}">Collectify トップへ</a></p>
</body>
</html>`;
}

export default async function handler(req: any, res: any) {
  const url = new URL(req.url, "https://placeholder.local");
  const type = url.searchParams.get("type") || "item";
  const id = url.searchParams.get("id") || "";
  const ua = String(req.headers["user-agent"] || "");
  const isBot = BOT_RE.test(ua);
  const origin = originOf(req);

  try {
    if (type === "notfound") {
      res.statusCode = 404;
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.setHeader("cache-control", "public, s-maxage=600, stale-while-revalidate=86400");
      res.end(notFoundHtml());
      return;
    }

    if (type in DOC_PAGES) {
      res.statusCode = 200;
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.setHeader("cache-control", "public, s-maxage=3600, stale-while-revalidate=86400");
      res.end(docHtml(DOC_PAGES[type]));
      return;
    }

    if (type === "character") {
      if (!UUID_RE.test(id)) {
        res.statusCode = 404;
        res.setHeader("content-type", "text/plain; charset=utf-8");
        res.end("Not found");
        return;
      }
      const character = await loadCharacter(id);
      if (!character) {
        res.statusCode = isBot ? 404 : 302;
        if (!isBot) res.setHeader("location", characterPath(id));
        res.end();
        return;
      }
      const items = await loadCharacterItems(character.id).catch(() => []);
      res.statusCode = 200;
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.setHeader("cache-control", "public, s-maxage=600, stale-while-revalidate=86400");
      res.end(characterHtml(character, items, origin, isBot));
      return;
    }

    if (type === "item") {
      if (!UUID_RE.test(id)) {
        res.statusCode = 404;
        res.setHeader("content-type", "text/plain; charset=utf-8");
        res.end("Not found");
        return;
      }
      const item = await loadItem(id);
      if (!item) {
        // 見つからないときもアプリ本体に任せる（人間はアプリ側の表示を見る）
        res.statusCode = isBot ? 404 : 302;
        if (!isBot) res.setHeader("location", `/item/${id}`);
        res.end();
        return;
      }
      res.statusCode = 200;
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.setHeader("cache-control", "public, s-maxage=600, stale-while-revalidate=86400");
      res.end(itemHtml(origin, item, isBot));
      return;
    }

    if (SHARE_TYPES.has(type) && id) {
      const upstream = await fetch(
        `${SUPABASE_URL}/functions/v1/og-image?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`,
        { headers: { "user-agent": ua } }
      );
      const body = await upstream.text();
      res.statusCode = upstream.ok ? 200 : 502;
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.setHeader("cache-control", "public, s-maxage=600, stale-while-revalidate=86400");
      res.end(body);
      return;
    }

    res.statusCode = 400;
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.end("Bad request");
  } catch {
    res.statusCode = 302;
    res.setHeader("location", "/");
    res.end();
  }
}
