/**
 * 翻訳モジュール: goodsApps
 * 対象: 比較LP（/goods-apps）。検索エンジン・AIからの「グッズ管理アプリ選び」の入口。
 *
 * 比較表のMeMory・COLLEMOは公開ストア情報だけでは詳細を確認できなかったため、
 * 断定的な記述は避け、カテゴリとしての一般的な特徴にとどめている（ウマカンは公式の説明文で確認済み）。
 */
export const goodsApps = {
  ja: {
    docTitle: "推し活グッズ管理アプリの選び方｜ダブり買い・コンプ・交換で比較 | Collectify",
    kicker: "グッズ管理アプリの選び方",
    h1: "推し活のグッズ管理アプリ、何を基準に選ぶ？",
    lead1:
      "グッズ管理アプリは、かわいく並べるもの、予約と支払いを忘れないもの、相場を見るものに分かれます。Collectifyは「公式のラインナップと自分の所持を突き合わせて、コンプと交換まで進める図鑑」です。",
    lead2:
      "ポケモンカードなどの相場確認やデッキ管理が目的の方には向きません。Collectifyは推しのトレカ・フォトカードの所持管理と交換を対象にしています。",
    compareHeading: "グッズ管理アプリの比較",
    compareNote:
      "比較表は各サービスの公式ストア掲載・公式サイトの説明に基づく、一般的な特徴の整理です。実際の仕様は変更されることがあるため、最新情報は各サービスの公式情報をご確認ください。",
    columns: ["MeMory", "ウマカン", "COLLEMO", "Notion・スプレッドシート", "Collectify"],
    rows: [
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
        cells: ["公開情報に記載なし", "公開情報に記載なし", "公開情報に記載なし", "機能なし（自分で管理）", "ダブりから交換に出せる"],
      },
      {
        feature: "相場・デッキ管理",
        cells: ["対象外", "対象外", "対象外", "対象外", "対象外（トレカは所持・交換向け）"],
      },
      {
        feature: "利用環境",
        cells: ["スマホアプリ", "スマホアプリ", "スマホアプリ", "Webブラウザ", "Webブラウザ（インストール不要）"],
      },
    ],
    notFitHeading: "向いていない用途",
    notFit: [
      "匿名配送のフリマ取引がしたい方（Collectifyはフリマではありません）",
      "ポケモンカードなどの相場確認・デッキ構築がしたい方（対象外です）",
      "ライブ予定の管理やうちわ作成がしたい方（Collectifyの機能ではありません）",
    ],
    notFitTradeLink: "交換の仕組みはこちら",
    faqHeading: "よくある質問",
    faq: [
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
      { q: "無料で使える範囲は？", a: "基本的な登録・コレクション表示・コンプ確認・交換は無料でご利用いただけます。詳しい範囲はアプリ内の料金ページをご確認ください。" },
      { q: "iPhone以外でも使える？", a: "はい。CollectifyはWebブラウザで使えるため、iPhone・Android・PCなど端末を問わずアクセスできます。" },
      {
        q: "どんなグッズに向く？",
        a: "缶バッジ、アクリルスタンド、トレーディングカード、ぬいぐるみ、一番くじ、ガチャなど、公式に発売されているグッズ全般に向いています。",
      },
    ],
    ctaHeading: "公式カタログから登録してみる",
    ctaStart: "はじめる",
    ctaHowToUse: "使い方を見る",
  },
  en: {
    docTitle: "How to choose a fan-goods tracker app | Collectify",
    kicker: "Choosing a goods-tracking app",
    h1: "What should you look for in a fan-goods tracker app?",
    lead1:
      "Goods-tracking apps generally fall into three kinds: pretty photo logs, reminder/budget apps, and price-check apps. Collectify is a catalog that matches the official lineup against what you own, tracks completion, and lets you trade duplicates.",
    lead2:
      "If you want price checks or deck building for trading card games, Collectify isn't for you — it's for tracking and trading your own fan trading cards / photo cards.",
    compareHeading: "Comparing goods-tracking apps",
    compareNote:
      "This table summarizes general characteristics based on each service's public store listing and official site. Features can change, so check each service's own site for the latest details.",
    columns: ["MeMory", "Umakan", "COLLEMO", "Notion / Spreadsheet", "Collectify"],
    rows: [
      {
        feature: "How you register goods",
        cells: ["Mostly photo/manual entry", "Mostly photo/manual entry (custom tags & fields)", "Mostly photo/manual entry", "You type into cells", "Pick from the official catalog (manual entry too)"],
      },
      {
        feature: "Checking series completion",
        cells: ["Mostly a list view", "List view with tags/sorting", "Mostly a list view", "You build your own formulas", "Automatic per-series completion tracking"],
      },
      { feature: "Trading duplicates", cells: ["Not listed publicly", "Not listed publicly", "Not listed publicly", "No feature (manual)", "List duplicates for trade"] },
      { feature: "Price checks / deck building", cells: ["Not covered", "Not covered", "Not covered", "Not covered", "Not covered (cards are for owning/trading)"] },
      { feature: "Platform", cells: ["Mobile app", "Mobile app", "Mobile app", "Web browser", "Web browser (no install)"] },
    ],
    notFitHeading: "Not a good fit if you want",
    notFit: [
      "Anonymous-shipping flea-market trading (Collectify isn't a marketplace)",
      "Price checks or deck building for trading card games (not covered)",
      "Managing live schedules or making uchiwa fan signs (not a Collectify feature)",
    ],
    notFitTradeLink: "See how trading works",
    faqHeading: "FAQ",
    faq: [
      { q: "What is a fan-goods tracker app?", a: "An app for recording what fan merch you own or want, so you can see your collection's status. Some are just photo logs; others, like Collectify, link to an official catalog to track completion and trades." },
      { q: "How do I avoid buying duplicates?", a: "Check your tracker before buying. Collectify lets you register items from the official catalog, so you can check what you own even in-store." },
      { q: "How is this different from Notion or a spreadsheet?", a: "Notion and spreadsheets are flexible but you have to build the list view and completion tracking yourself. Collectify links to the official catalog so completion and duplicates show automatically." },
      { q: "Can this replace a goods-trading app?", a: "No. Collectify isn't an anonymous-shipping marketplace — trading is built into the collection-tracking feature, and you chat with the other person before agreeing to anything." },
      { q: "What's included for free?", a: "Registering items, viewing your collection, tracking completion and trading are free. See the in-app pricing page for details." },
      { q: "Does it work on Android, not just iPhone?", a: "Yes — Collectify runs in a web browser, so it works on iPhone, Android and PC." },
      { q: "What kinds of goods does this suit?", a: "Can badges, acrylic stands, trading cards, plushies, ichiban kuji prizes, gacha and other officially released goods." },
    ],
    ctaHeading: "Start from the official catalog",
    ctaStart: "Get started",
    ctaHowToUse: "See how it works",
  },
};
