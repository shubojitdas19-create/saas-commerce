import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { journalArticles, stores } from "@repo/db";
import { eq, desc } from "drizzle-orm";
import crypto from "crypto";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return NextResponse.json({}, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

// GET: Return all published journal articles
export async function GET(
  req: Request,
  { params }: { params: Promise<{ storeSlug: string }> }
) {
  try {
    const { storeSlug } = await params;
    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
    });

    if (!store) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    const articles = await db.query.journalArticles.findMany({
      where: eq(journalArticles.storeId, store.id),
      orderBy: [desc(journalArticles.publishedAt)],
    });

    return NextResponse.json({
      success: true,
      data: articles,
    }, {
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  } catch (error) {
    console.error("Journal GET API Error:", error);
    return NextResponse.json({ error: "Failed to fetch journal articles." }, { status: 500 });
  }
}

// POST: Publish a new journal/blog article
export async function POST(
  req: Request,
  { params }: { params: Promise<{ storeSlug: string }> }
) {
  try {
    const { storeSlug } = await params;
    const body = await req.json();

    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
    });

    if (!store) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    const {
      title,
      excerpt,
      categoryId,
      coverImage,
      heroCaption,
      authorName,
      authorRole,
      authorBio,
      authorAvatar,
      readTime,
      leadParagraph,
      bodyParagraphs,
      stepsHeading,
      steps,
      careTip,
      featuredProductSlugs,
      slug,
    } = body;

    if (!title || !excerpt) {
      return NextResponse.json({ error: "Article title and excerpt are required." }, { status: 400 });
    }

    const articleId = crypto.randomUUID();
    const cleanSlug = slug || title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "");

    await db.insert(journalArticles).values({
      id: articleId,
      storeId: store.id,
      slug: cleanSlug,
      title,
      excerpt,
      categoryId: categoryId || "seasonal-care",
      coverImage: coverImage || "/images/hero-rooftop.png",
      heroCaption: heroCaption || title,
      authorName: authorName || "Abhay Sen",
      authorRole: authorRole || "Founder & Master Grower",
      authorBio: authorBio || "Cultivating acclimatised botanical specimens in Kolkata.",
      authorAvatar: authorAvatar || "/images/customer-1.jpg",
      readTime: readTime || "4 min read",
      leadParagraph: leadParagraph || excerpt,
      bodyParagraphs: typeof bodyParagraphs === "string" ? bodyParagraphs : JSON.stringify(bodyParagraphs || []),
      stepsHeading: stepsHeading || "Step-by-step Guide",
      steps: typeof steps === "string" ? steps : JSON.stringify(steps || []),
      careTip: careTip || "Keep in bright indirect light and water only when the topsoil feels dry.",
      featuredProductSlugs: typeof featuredProductSlugs === "string" ? featuredProductSlugs : JSON.stringify(featuredProductSlugs || []),
      isPublished: true,
    });

    return NextResponse.json({
      success: true,
      articleId,
      slug: cleanSlug,
    }, {
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  } catch (error) {
    console.error("Journal POST API Error:", error);
    return NextResponse.json({ error: "Failed to create journal article." }, { status: 500 });
  }
}
