import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowRight, ChevronRight } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { BackButton } from "@/components/navigation/BackButton";
import { useLanguage } from "@/contexts/LanguageContext";
import { typePages, TYPE_SLUGS, type TypeSlug } from "@/translations/modules/typePages";

function isTypeSlug(slug: string | undefined): slug is TypeSlug {
  return !!slug && (TYPE_SLUGS as readonly string[]).includes(slug);
}

/**
 * グッズの種類ごとの小さな案内ページ。/types/:slug（can-badge / acrylic-stand / trading-card / plush）
 * 「缶バッジ 管理 アプリ」等、種類名+管理アプリの検索から、Collectifyの位置づけを短く伝える。
 */
export default function GoodsTypePage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { language } = useLanguage();
  const copy = typePages[language];
  const valid = isTypeSlug(slug);
  const page = valid ? copy.pages[slug] : null;

  useEffect(() => {
    if (!page) return;
    const prev = document.title;
    document.title = page.docTitle;
    return () => {
      document.title = prev;
    };
  }, [page]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <main className="container mx-auto flex-1 px-4 pb-nav pt-6 sm:pb-10">
        <div className="mx-auto max-w-2xl space-y-6">
          <BackButton fallbackTo="/goods-apps" className="-ml-2" />
          {!page ? (
            <EmptyState pose="think" title={copy.notFoundTitle} />
          ) : (
            <>
              <header className="space-y-2">
                <span className="inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                  {copy.kicker}
                </span>
                <h1 className="text-xl font-bold leading-snug">{page.h1}</h1>
                <p className="text-sm leading-relaxed text-muted-foreground">{page.lead}</p>
              </header>
              <div className="flex flex-wrap gap-2">
                <Button className="gap-1.5 rounded-full" onClick={() => navigate("/try")}>
                  {copy.ctaStart}
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button variant="outline" className="gap-1 rounded-full" onClick={() => navigate("/goods-apps")}>
                  {copy.toGoodsApps}
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
