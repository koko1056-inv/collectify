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
 *  - type=how-to-use / privacy / terms / tokushoho / goods-apps / trade-guide / types-* :
 *      固有の title・description・canonical を持つ静的ページ（DOC_PAGES）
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
  const title = `${character.name}のグッズ図鑑｜一覧・コンプ・交換 - Collectify`;
  const description = `${content}「${character.name}」の公式系グッズを一覧にしています。持っている人・交換できる人がわかる、推しグッズの図鑑アプリ Collectify。販売そのものは公式・各店舗をご確認ください。`;
  const lead = `${content}公開グッズをカタログから掲載しています。所持登録をすると、コンプ状況とダブが見えるようになります。販売そのものは公式・各店舗をご確認ください（Collectifyは公式の代わりではありません）。`;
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
  <h1>${esc(character.name)}のグッズ図鑑</h1>
  <p>${esc(lead)}</p>
  ${character.contentName ? `<p><a href="${esc(SITE_URL + contentCatalogPath(character.contentName))}">${esc(character.contentName)}の他のグッズを見る</a></p>` : ""}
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

interface DocPage {
  path: string;
  title: string;
  description: string;
  heading: string;
  /** 見出し直下のリード文（複数段落可） */
  body: string[];
  /** リード文のあとに続く追加HTML（比較表・FAQ・手順など。esc済みの完成HTML文字列をここで組み立てる） */
  extraHtml?: string;
  jsonLd?: unknown;
}


/** FAQ の配列から <dl> と FAQPage の mainEntity を両方作る */
function faqSection(faqs: { q: string; a: string }[]) {
  const html = `<section><h2>よくある質問</h2><dl>${faqs
    .map((f) => `<dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd>`)
    .join("")}</dl></section>`;
  const mainEntity = faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  }));
  return { html, mainEntity };
}

const GOODS_APPS_FAQS = [
  {
    q: "推し活のグッズ管理アプリとは？",
    a: "持っているグッズ・欲しいグッズを記録し、コレクションの状況を把握するためのアプリです。写真を撮って残すだけのものから、公式カタログと連動してコンプ状況や交換まで扱うものまで幅があります。",
  },
  {
    q: "ダブり買いを防ぐには？",
    a: "買う前にアプリで所持状況を確認する習慣をつけることです。Collectifyは公式カタログから持っているグッズを登録するので、店頭でもすぐに所持状況を見返せます。",
  },
  {
    q: "スプレッドシートやNotionと何が違う？",
    a: "スプレッドシートやNotionは自由度が高い一方、グッズの一覧やコンプ状況の集計は自分で作り込む必要があります。Collectifyは公式カタログとひもづいているため、登録するとシリーズのコンプ状況やダブりが自動で見えます。",
  },
  {
    q: "グッズ交換アプリ（ゆずもと等）の代わりになる？",
    a: "いいえ。Collectifyは匿名配送の個人間取引所ではなく、コレクション管理と一体になった交換機能です。発送方法などはチャットで相談しながら進める、顔の見える交換を想定しています。",
  },
  {
    q: "無料で使える範囲は？",
    a: "基本的な登録・コレクション表示・コンプ確認・交換は無料でご利用いただけます。詳しい範囲はアプリ内の料金ページをご確認ください。",
  },
  {
    q: "iPhone以外でも使える？",
    a: "はい。CollectifyはWebブラウザで使えるため、iPhone・Android・PCなど端末を問わずアクセスできます。",
  },
  {
    q: "どんなグッズに向く？",
    a: "缶バッジ、アクリルスタンド、トレーディングカード、ぬいぐるみ、一番くじ、ガチャなど、公式に発売されているグッズ全般に向いています。",
  },
];

/**
 * 比較表に載せる項目。MeMory・COLLEMO は公開ストア情報だけでは詳細を確認できなかったため、
 * 断定的な記述は避け、カテゴリとしての一般的な特徴にとどめている（ウマカンは公式の説明文で確認済み）。
 * 「交換」「相場・デッキ管理」以外は、いずれのアプリも更新で変わりうるため脚注で明記する。
 */
const COMPARE_ROWS: { feature: string; cells: string[] }[] = [
  {
    feature: "グッズの登録方法",
    cells: [
      "写真・手入力が中心",
      "写真・手入力が中心（タグや項目を自由に設定できる）",
      "写真・手入力が中心",
      "自分でセルに入力",
      "公式カタログから選んで登録（手入力も可）",
    ],
  },
  {
    feature: "シリーズのコンプ確認",
    cells: [
      "一覧表示が中心",
      "タグ・並べ替えでの一覧表示",
      "一覧表示が中心",
      "自分で数式を作る必要がある",
      "シリーズ単位で自動集計・コンプ表示",
    ],
  },
  {
    feature: "ダブりの交換",
    cells: [
      "公開情報に記載なし",
      "公開情報に記載なし",
      "公開情報に記載なし",
      "機能なし（自分で管理）",
      "ダブりから交換に出せる",
    ],
  },
  {
    feature: "相場・デッキ管理",
    cells: ["対象外", "対象外", "対象外", "対象外", "対象外（トレカは所持・交換向け）"],
  },
  {
    feature: "利用環境",
    cells: ["スマホアプリ", "スマホアプリ", "スマホアプリ", "Webブラウザ", "Webブラウザ（インストール不要）"],
  },
];
const COMPARE_COLUMNS = ["MeMory", "ウマカン", "COLLEMO", "Notion・スプレッドシート", "Collectify"];

function compareTableHtml(): string {
  const head = `<tr><th scope="col">項目</th>${COMPARE_COLUMNS.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr>`;
  const rows = COMPARE_ROWS.map(
    (r) => `<tr><th scope="row">${esc(r.feature)}</th>${r.cells.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`
  ).join("");
  return (
    `<section><h2>グッズ管理アプリの比較</h2>` +
    `<table><thead>${head}</thead><tbody>${rows}</tbody></table>` +
    `<p>比較表は各サービスの公式ストア掲載・公式サイトの説明に基づく、2026年時点の一般的な特徴の整理です。実際の仕様は変更されることがあるため、最新情報は各サービスの公式情報をご確認ください。</p>` +
    `</section>`
  );
}

const goodsAppsFaq = faqSection(GOODS_APPS_FAQS);

const HOWTO_STEPS = [
  { name: "グッズを入れる", text: "持っているグッズを登録します。写真を撮るとAIが名前・作品・値段を読み取って下書きにします。一覧から選んでシリーズまるごと登録することもできます。" },
  { name: "眺める・整える", text: "集めたグッズをコレクション画面で一覧にします。作品で絞ったり、持ってる・ほしい・予約中で分けて見られます。" },
  { name: "コンプを目指す", text: "シリーズやキャラのグッズが全部そろっているか、コンプ状況を確認します。" },
  { name: "推しの部屋をつくる", text: "好きなグッズを選んで、自分だけの推しの部屋に飾ります。" },
  { name: "ダブったグッズを交換する", text: "ダブったグッズは「交換に出す」、欲しいグッズは「ほしい」に登録すると、両方の条件が合う相手を探せます。" },
  { name: "みんなの投稿を見る", text: "お題イベントへの参加や、同じグッズを持っている人・ほしい人の投稿を見て交流します。" },
];

const DOC_PAGES: Record<string, DocPage> = {
  "how-to-use": {
    path: "/how-to-use",
    title: "Collectifyの使い方｜グッズを登録してコンプと交換まで",
    description:
      "カタログから探す、所持を付ける、欠品を見る、ダブを交換に出す、までの流れ。推しグッズの図鑑アプリ Collectify の使い方を紹介します。",
    heading: "Collectifyの使い方",
    body: [
      "グッズの登録 → コレクションを眺める → シリーズのコンプを目指す → 推しの部屋をつくる → ダブったグッズを交換する → みんなの投稿を見る、という流れで楽しめます。",
    ],
    extraHtml: `<section><h2>使い方の手順</h2><ol>${HOWTO_STEPS.map((s) => `<li><strong>${esc(s.name)}</strong> — ${esc(s.text)}</li>`).join("")}</ol></section>`,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: "Collectifyの使い方",
      step: HOWTO_STEPS.map((s) => ({ "@type": "HowToStep", name: s.name, text: s.text })),
    },
  },
  privacy: {
    path: "/privacy",
    title: "プライバシーポリシー | Collectify",
    description:
      "Collectify のプライバシーポリシー。取得する情報、利用目的、第三者への提供、保存期間、ユーザーの権利について説明します。",
    heading: "プライバシーポリシー",
    body: [
      "Collectify で取り扱うユーザーの個人情報について、個人情報保護法をはじめとする各国の法令に従って定めたプライバシーポリシーです。詳しい内容はアプリ内でご確認いただけます。",
    ],
  },
  terms: {
    path: "/terms",
    title: "利用規約 | Collectify",
    description:
      "Collectify の利用規約。サービス内容、禁止事項、グッズ交換、ポイント・有料プランの利用条件などを定めています。",
    heading: "利用規約",
    body: ["推し活グッズの管理・交換アプリ「Collectify」の利用条件を定めた規約です。詳しい内容はアプリ内でご確認いただけます。"],
  },
  tokushoho: {
    path: "/tokushoho",
    title: "特定商取引法に基づく表記 | Collectify",
    description: "Collectify のポイント購入・有料プランについての、特定商取引法に基づく表記です。",
    heading: "特定商取引法に基づく表記",
    body: ["ポイントの購入・有料プランの販売条件（価格、お支払い方法、返品・キャンセルなど）についての表記です。詳しい内容はアプリ内でご確認いただけます。"],
  },
  "goods-apps": {
    path: "/goods-apps",
    title: "推し活グッズ管理アプリの選び方｜ダブり買い・コンプ・交換で比較",
    description:
      "写真だけの持ち物帳、予約・家計アプリ、相場付きトレカアプリとの違いを整理。公式カタログとコンプ管理、ダブの交換までやりたい人向けに Collectify の位置づけを説明します。",
    heading: "推し活のグッズ管理アプリ、何を基準に選ぶ？",
    body: [
      "グッズ管理アプリは、かわいく並べるもの、予約と支払いを忘れないもの、相場を見るものに分かれます。Collectify は「公式のラインナップと自分の所持を突き合わせて、コンプと交換まで進める図鑑」です。",
      "ポケモンカードなどの相場確認やデッキ管理が目的の方には向きません。Collectifyは推しのトレカ・フォトカードの所持管理と交換を対象にしています。",
    ],
    extraHtml:
      compareTableHtml() +
      `<section><h2>向いていない用途</h2><ul>` +
      `<li>匿名配送のフリマ取引がしたい方（Collectifyはフリマではありません。<a href="${esc(SITE_URL + "/trade-guide")}">交換の仕組みはこちら</a>）</li>` +
      `<li>ポケモンカードなどの相場確認・デッキ構築がしたい方（対象外です）</li>` +
      `<li>ライブ予定の管理やうちわ作成がしたい方（Collectifyの機能ではありません）</li>` +
      `</ul></section>` +
      goodsAppsFaq.html,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: goodsAppsFaq.mainEntity,
    },
  },
  "trade-guide": {
    path: "/trade-guide",
    title: "推しグッズの交換を、図鑑のダブから始める｜Collectify",
    description:
      "持っているものとダブを一覧にして、交換に出せます。匿名配送のフリマや、終了したゆずもとの代替ではなく、コレクション管理と一体になった交換です。",
    heading: "ダブった推しグッズを、図鑑から交換に出す",
    body: [
      "Yahoo!フリマなどの匿名配送フリマは、知らない相手と個別に売買するサービスです。Collectifyの交換はコレクション管理から見つかったダブりを、相手とチャットで相談しながら進める機能で、匿名配送の取引所ではありません。",
      "グッズ交換専用アプリ「ゆずもと」はサービスを終了しています。Collectifyは交換専用アプリではなく、グッズの図鑑機能と一体になった交換として使えます。",
    ],
    extraHtml: `<section><h2>交換の流れ</h2><ol>` +
      `<li>グッズを登録すると、持っているもの・ダブったものが自動でわかります</li>` +
      `<li>ダブったグッズを「交換に出す」、欲しいグッズを「ほしい」に登録します</li>` +
      `<li>条件が合う相手が見つかったら、申し込む前にチャットで相談できます</li>` +
      `<li>交換が決まったら「進行中」で発送・受け取りを報告します</li>` +
      `</ol></section>`,
  },
  "types-can-badge": {
    path: "/types/can-badge",
    title: "缶バッジの所持と個数を管理する｜Collectify",
    description: "缶バッジの所持・個数・ダブりを公式カタログから管理。コンプ状況の確認とダブりの交換ができます。",
    heading: "缶バッジの管理と交換",
    body: [
      "一番くじやガチャで複数手に入りやすい缶バッジは、どれを何個持っているかが分かりにくくなりがちです。Collectifyは公式カタログから登録して所持数を管理でき、ダブった缶バッジは交換に出せます。",
    ],
  },
  "types-acrylic-stand": {
    path: "/types/acrylic-stand",
    title: "アクリルスタンド（アクスタ）の管理と交換｜Collectify",
    description: "アクスタの所持・コンプ状況を公式カタログから管理。ダブったアクスタは交換に出せます。",
    heading: "アクリルスタンド（アクスタ）の管理と交換",
    body: ["シリーズ展開の多いアクリルスタンドも、公式カタログからコンプ状況を確認できます。ダブったアクスタは交換に出せます。"],
  },
  "types-trading-card": {
    path: "/types/trading-card",
    title: "推しのトレカ・フォトカードの管理と交換｜Collectify",
    description: "推しのトレカ・フォトカードの所持管理と交換。相場確認・デッキ管理アプリではありません。",
    heading: "トレーディングカード・フォトカードの管理と交換",
    body: [
      "Collectifyは、ポケモンカードなどの相場確認やデッキ管理には対応していません。推しのトレカ・フォトカードの所持管理と、ダブったカードの交換を対象にしたアプリです。",
    ],
  },
  "types-plush": {
    path: "/types/plush",
    title: "ぬいぐるみ（ぬい）の管理と交換｜Collectify",
    description: "ぬいぐるみの所持・コンプ状況を公式カタログから管理。ダブったぬいは交換に出せます。",
    heading: "ぬいぐるみ（ぬい）の管理と交換",
    body: ["シリーズごとに展開されるぬいぐるみも、公式カタログからコンプ状況を確認できます。ダブったぬいは交換に出せます。"],
  },
};

function docHtml(doc: DocPage): string {
  const pageUrl = `${SITE_URL}${doc.path}`;
  return `<!DOCTYPE html>
<html lang="ja">
<head>
  ${htmlHead({ title: doc.title, description: doc.description, canonical: pageUrl, jsonLd: doc.jsonLd })}
  <meta property="og:type" content="website" />
</head>
<body>
  <h1>${esc(doc.heading)}</h1>
  ${doc.body.map((p) => `<p>${esc(p)}</p>`).join("")}
  ${doc.extraHtml ?? ""}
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

    // /types/:slug のうち一覧に無いもの（未知の種類）はボット向けに404
    if (type.startsWith("types-")) {
      res.statusCode = 404;
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.setHeader("cache-control", "public, s-maxage=600, stale-while-revalidate=86400");
      res.end(notFoundHtml());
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
