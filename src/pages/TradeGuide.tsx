import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ChevronRight } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { tradeGuide } from "@/translations/modules/tradeGuide";

/**
 * グッズ交換の説明LP。/trade-guide
 *
 * 「グッズ交換アプリ」で検索した人が、匿名配送のフリマ（Yahoo!フリマ等）や
 * サービス終了した「ゆずもと」と混同しないよう、違いを先に説明する。
 */
export default function TradeGuide() {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const copy = tradeGuide[language];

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

          <section aria-labelledby="compare-heading" className="space-y-2">
            <h2 id="compare-heading" className="text-lg font-bold">
              {copy.compareHeading}
            </h2>
            <ul className="space-y-2">
              {copy.compareRows.map((row) => (
                <li key={row.a} className="rounded-2xl border bg-card p-3">
                  <p className="text-sm font-bold">{row.a}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{row.b}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="flow-heading" className="space-y-3">
            <h2 id="flow-heading" className="text-lg font-bold">
              {copy.flowHeading}
            </h2>
            <ol className="space-y-3">
              {copy.flow.map((step, i) => (
                <li key={step} className="flex gap-3 rounded-2xl border bg-card p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold tabular-nums text-primary-foreground">
                    {i + 1}
                  </span>
                  <p className="text-sm leading-relaxed">{step}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="flex flex-col items-center gap-3 pb-6 text-center">
            <h2 className="text-xl font-bold">{copy.ctaHeading}</h2>
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="lg" className="gap-1.5 rounded-full" onClick={() => navigate("/try")}>
                {copy.ctaStart}
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" className="rounded-full" onClick={() => navigate("/goods-apps")}>
                {copy.ctaGoodsApps}
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
