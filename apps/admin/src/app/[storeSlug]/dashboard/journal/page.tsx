import { db } from "@/lib/db";
import { stores, journalArticles } from "@repo/db";
import { eq, desc } from "drizzle-orm";
import { BookOpen, Calendar, Clock, ExternalLink, Sparkles, User, Tag } from "lucide-react";
import { JournalEditor } from "./journal-editor";

export const dynamic = "force-dynamic";

export default async function AdminJournalPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;
  const store = await db.query.stores.findFirst({
    where: eq(stores.slug, storeSlug),
  });

  if (!store) {
    return <div className="p-8 text-zinc-500">Store not found.</div>;
  }

  const articles = await db.query.journalArticles.findMany({
    where: eq(journalArticles.storeId, store.id),
    orderBy: [desc(journalArticles.publishedAt)],
  });

  return (
    <div className="w-full space-y-6 sm:space-y-8 max-w-6xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-zinc-200 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full mb-1">
            <BookOpen className="size-3.5" /> Editorial Content &amp; SEO Engine
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">Plant Care Journal &amp; Guides</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Write unlimited articles, masterclasses, and care tips. Articles rank on Google and link directly to products in your shop.
          </p>
        </div>
        <div className="text-sm font-semibold text-zinc-600 bg-zinc-100 px-4 py-2 rounded-xl shrink-0">
          {articles.length} Custom Articles Published
        </div>
      </div>

      {/* Editor Component */}
      <JournalEditor storeSlug={storeSlug} />

      {/* Published Articles List */}
      <div className="space-y-4 pt-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-500">
          Published Articles in Storefront Database ({articles.length})
        </h3>

        {articles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center bg-zinc-50/50">
            <BookOpen className="size-8 text-zinc-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-zinc-700">No custom articles published yet.</p>
            <p className="text-xs text-zinc-500 mt-1">
              Your storefront currently displays the core verified nursery guides. Click &quot;Write New Journal Article&quot; above to publish your first article!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {articles.map((art) => (
              <article key={art.id} className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-zinc-500">
                    <span className="font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      {art.categoryId}
                    </span>
                    <span className="flex items-center gap-1 font-medium">
                      <Clock className="size-3" /> {art.readTime}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-zinc-900 line-clamp-2">{art.title}</h4>
                  <p className="text-xs text-zinc-600 line-clamp-2">{art.excerpt}</p>
                </div>

                <div className="border-t border-zinc-100 pt-3 flex items-center justify-between text-xs text-zinc-500">
                  <span className="flex items-center gap-1 font-medium text-zinc-700">
                    <User className="size-3.5" /> {art.authorName}
                  </span>
                  <a
                    href={`http://localhost:3001/journal/${art.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    View on Storefront <ExternalLink className="size-3" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
