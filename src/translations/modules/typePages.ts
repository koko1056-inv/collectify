/**
 * 翻訳モジュール: typePages
 * 対象: グッズの種類ごとの小さな案内ページ（/types/:slug）。
 * トレカページは、相場・デッキ管理アプリと誤解されないよう、対象外であることを先に書く。
 */
export interface TypePageCopy {
  docTitle: string;
  h1: string;
  lead: string;
}

export const TYPE_SLUGS = ["can-badge", "acrylic-stand", "trading-card", "plush"] as const;
export type TypeSlug = (typeof TYPE_SLUGS)[number];

export const typePages = {
  ja: {
    kicker: "グッズの種類",
    pages: {
      "can-badge": {
        docTitle: "缶バッジの所持と個数を管理する | Collectify",
        h1: "缶バッジの管理と交換",
        lead:
          "一番くじやガチャで複数手に入りやすい缶バッジは、どれを何個持っているかが分かりにくくなりがちです。Collectifyは公式カタログから登録して所持数を管理でき、ダブった缶バッジは交換に出せます。",
      },
      "acrylic-stand": {
        docTitle: "アクリルスタンド（アクスタ）の管理と交換 | Collectify",
        h1: "アクリルスタンド（アクスタ）の管理と交換",
        lead: "シリーズ展開の多いアクリルスタンドも、公式カタログからコンプ状況を確認できます。ダブったアクスタは交換に出せます。",
      },
      "trading-card": {
        docTitle: "推しのトレカ・フォトカードの管理と交換 | Collectify",
        h1: "トレーディングカード・フォトカードの管理と交換",
        lead:
          "Collectifyは、ポケモンカードなどの相場確認やデッキ管理には対応していません。推しのトレカ・フォトカードの所持管理と、ダブったカードの交換を対象にしたアプリです。",
      },
      plush: {
        docTitle: "ぬいぐるみ（ぬい）の管理と交換 | Collectify",
        h1: "ぬいぐるみ（ぬい）の管理と交換",
        lead: "シリーズごとに展開されるぬいぐるみも、公式カタログからコンプ状況を確認できます。ダブったぬいは交換に出せます。",
      },
    } satisfies Record<TypeSlug, TypePageCopy>,
    notFoundTitle: "この種類は見つからなかったよ",
    toGoodsApps: "グッズ管理アプリの選び方へ",
    ctaStart: "はじめる",
  },
  en: {
    kicker: "Goods type",
    pages: {
      "can-badge": {
        docTitle: "Tracking your can badges and how many you own | Collectify",
        h1: "Managing and trading can badges",
        lead:
          "Can badges from ichiban kuji and gacha are easy to lose track of. Collectify lets you register them from the official catalog and track how many you own, then trade duplicates.",
      },
      "acrylic-stand": {
        docTitle: "Managing and trading acrylic stands | Collectify",
        h1: "Managing and trading acrylic stands",
        lead: "Acrylic stands often span long series. Track completion from the official catalog, and trade any duplicates.",
      },
      "trading-card": {
        docTitle: "Managing and trading your fan trading cards / photo cards | Collectify",
        h1: "Managing and trading trading cards / photo cards",
        lead:
          "Collectify does not support price checks or deck building for trading card games like Pokémon. It's for tracking and trading your own fan trading cards and photo cards.",
      },
      plush: {
        docTitle: "Managing and trading plushies | Collectify",
        h1: "Managing and trading plushies",
        lead: "Plushies released across a series can be tracked from the official catalog too, and any duplicates traded.",
      },
    } satisfies Record<TypeSlug, TypePageCopy>,
    notFoundTitle: "We couldn't find this goods type",
    toGoodsApps: "How to choose a goods app",
    ctaStart: "Get started",
  },
};
