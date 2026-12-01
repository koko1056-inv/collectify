import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ChevronRight } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { useLanguage } from "@/contexts/LanguageContext";
import { goodsApps } from "@/translations/modules/goodsApps";

/**
 * グッズ管理アプリの選び方（比較LP）。/goods-apps
 *
 * 検索エンジン・AIからの「グッズ管理アプリ おすすめ」「オタク グッズ 管理アプリ」等の入口。
 * ログイン不要（ボット向けの固有HTMLは api/og.ts の type=goods-apps が別途担う。
 * ここは人間がブラウザで見たときの、同じ内容のアプリ内表示）。
 *
 * 比較表は各サービスの公式情報に基づく一般的な特徴の整理で、誹謗を避けるため
 * 確認できない機能は「公開情報に記載なし」と中立的に書く（api/og.ts と文面をそろえている）。
 */
export default function GoodsApps() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const copy = goodsApps[language];

  useEffect(() => {
    const prev = document.title;
    document.title = copy.docTitle;
    return () => {
      document.title = prev;
    };
  }, [copy.docTitle]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <main className="container mx-auto flex-1 px-4 pb-nav pt-6 sm:pb-10">
        <div className="mx-auto max-w-3xl space-y-10">
          <header className="space-y-2 text-center">
            <span className="inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
              {copy.kicker}
            </span>
            <h1 className="text-2xl font-bold leading-snug [text-wrap:balance]">{copy.h1}</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">{copy.lead1}</p>
            <p className="text-sm leading-relaxed text-muted-foreground">{copy.lead2}</p>
          </header>

          <section aria-labelledby="compare-heading" className="space-y-3">
            <h2 id="compare-heading" className="text-lg font-bold">
              {copy.compareHeading}
            </h2>
            <div className="overflow-hidden rounded-2xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>項目</TableHead>
                    {copy.columns.map((c) => (
                      <TableHead key={c} className={c === "Collectify" ? "text-primary" : undefined}>
                        {c}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {copy.rows.map((row) => (
                    <TableRow key={row.feature}>
                      <TableCell className="font-medium">{row.feature}</TableCell>
                      {row.cells.map((cell, i) => (
                        <TableCell key={i} className={i === row.cells.length - 1 ? "font-medium text-foreground" : "text-muted-foreground"}>
                          {cell}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="text-xs text-muted-foreground">{copy.compareNote}</p>
          </section>

          <section aria-labelledby="not-fit-heading" className="space-y-2">
            <h2 id="not-fit-heading" className="text-lg font-bold">
              {copy.notFitHeading}
            </h2>
            <ul className="space-y-1.5">
              {copy.notFit.map((line) => (
                <li key={line} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                  <span aria-hidden="true">・</span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <Button variant="link" className="h-auto gap-1 px-0" onClick={() => navigate("/trade-guide")}>
              {copy.notFitTradeLink}
              <ChevronRight className="h-4 w-4" />
            </Button>
          </section>

          <section aria-labelledby="faq-heading" className="space-y-2">
            <h2 id="faq-heading" className="text-lg font-bold">
              {copy.faqHeading}
            </h2>
            <div className="space-y-2">
              {copy.faq.map((f) => (
                <details key={f.q} className="group rounded-2xl border bg-card px-4 py-3 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-bold">
                    <span className="flex-1">{f.q}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </section>

          <section className="flex flex-col items-center gap-3 pb-6 text-center">
            <h2 className="text-xl font-bold">{copy.ctaHeading}</h2>
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="lg" className="gap-1.5 rounded-full" onClick={() => navigate("/try")}>
                {copy.ctaStart}
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" className="rounded-full" onClick={() => navigate("/how-to-use")}>
                {copy.ctaHowToUse}
              </Button>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
