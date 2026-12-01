import { db } from "@/lib/db";
import { stores, communityQuestions, communityAnswers } from "@repo/db";
import { eq, desc } from "drizzle-orm";
import { HelpCircle, MessageCircle, Sprout, Send, User, Calendar, MapPin, CheckCircle2 } from "lucide-react";
import { revalidatePath } from "next/cache";
import crypto from "crypto";

export const dynamic = "force-dynamic";

export default async function AdminCommunityPage({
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

  const questions = await db.query.communityQuestions.findMany({
    where: eq(communityQuestions.storeId, store.id),
    orderBy: [desc(communityQuestions.createdAt)],
    with: {
      answers: {
        orderBy: [desc(communityAnswers.createdAt)],
      },
    },
  });

  async function postOfficialAnswer(formData: FormData) {
    "use server";
    const questionId = String(formData.get("questionId") ?? "");
    const body = String(formData.get("body") ?? "").trim();
    const nurseryName = String(formData.get("nurseryName") ?? "Abhay's Roof Garden Collective");

    if (!questionId || !body) return;

    await db.insert(communityAnswers).values({
      id: crypto.randomUUID(),
      questionId,
      authorName: "Abhay Sen (Master Grower)",
      authorCity: "South Kolkata",
      body,
      isOfficialNursery: true,
      nurseryName,
      nurseryAvatar: "/images/customer-1.jpg",
      upvotes: 2,
    });

    revalidatePath(`/${storeSlug}/dashboard/community`);
  }

  return (
    <div className="w-full space-y-6 sm:space-y-8 max-w-6xl mx-auto pb-16">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-zinc-200 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full mb-1">
            <Sprout className="size-3.5" /> Plant Care Clinic Q&amp;A
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">Community Questions &amp; Answers</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Review questions submitted by plant parents on your storefront and publish verified grower replies.
          </p>
        </div>
        <div className="text-sm font-semibold text-zinc-600 bg-zinc-100 px-4 py-2 rounded-xl shrink-0">
          {questions.length} Questions Asked
        </div>
      </div>

      {/* Questions Stream */}
      {questions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-300 bg-zinc-50/50 p-12 text-center">
          <HelpCircle className="size-10 text-zinc-400 mb-3" />
          <h3 className="font-semibold text-zinc-900 text-lg">No questions submitted yet</h3>
          <p className="text-sm text-zinc-500 mt-1 max-w-sm">
            Questions asked by customers on your /community page will appear here permanently with photos and symptom details.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {questions.map((q) => (
            <article key={q.id} className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
              {/* Question Header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-block rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5">
                      {q.topicId}
                    </span>
                    <span className="text-xs font-semibold text-zinc-600">
                      Plant: <strong className="text-zinc-900">{q.plantName}</strong>
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-zinc-900">{q.title}</h2>
                </div>
                <div className="text-right text-xs text-zinc-500">
                  <div className="flex items-center gap-1.5 justify-end font-medium text-zinc-700">
                    <User className="size-3.5" /> {q.authorName}
                  </div>
                  <div className="flex items-center gap-1.5 justify-end mt-0.5">
                    <MapPin className="size-3" /> {q.authorCity || "Kolkata"}
                  </div>
                </div>
              </div>

              {/* Question Body */}
              <p className="text-sm text-zinc-700 leading-relaxed bg-zinc-50 p-4 rounded-xl border border-zinc-100">
                {q.body}
              </p>

              {/* Photo if attached */}
              {q.photo && (
                <div className="relative size-28 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
                  <img src={q.photo} alt="Plant symptom photo" className="object-cover size-full" />
                </div>
              )}

              {/* Existing Answers List */}
              <div className="border-t border-zinc-100 pt-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                  <MessageCircle className="size-3.5" /> Answers ({q.answers?.length ?? 0})
                </h4>
                {q.answers && q.answers.length > 0 ? (
                  <div className="space-y-2">
                    {q.answers.map((ans) => (
                      <div key={ans.id} className="rounded-xl bg-zinc-50/70 p-3.5 border border-zinc-200 text-xs text-zinc-800 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-zinc-900 flex items-center gap-1.5">
                            {ans.authorName}
                            {ans.isOfficialNursery && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                                <CheckCircle2 className="size-3" /> Verified Nursery
                              </span>
                            )}
                          </span>
                          <span className="text-zinc-500">
                            {new Date(ans.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                          </span>
                        </div>
                        <p className="text-zinc-700 leading-relaxed text-sm pt-1">{ans.body}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs italic text-zinc-400">No answers posted yet. Be the first to advise this customer!</p>
                )}
              </div>

              {/* Nursery Staff Reply Form */}
              <form action={postOfficialAnswer} className="border-t border-zinc-100 pt-3 flex flex-col sm:flex-row gap-2">
                <input type="hidden" name="questionId" value={q.id} />
                <input
                  type="text"
                  name="body"
                  required
                  placeholder="Write an official nursery advice reply..."
                  className="flex-1 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 transition"
                >
                  <Send className="size-3.5" /> Post Verified Advice
                </button>
              </form>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
