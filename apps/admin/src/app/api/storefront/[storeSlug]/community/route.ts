import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { communityQuestions, communityAnswers, stores, leads } from "@repo/db";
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

// GET: Return all community questions and answers for this store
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

    const questions = await db.query.communityQuestions.findMany({
      where: eq(communityQuestions.storeId, store.id),
      orderBy: [desc(communityQuestions.createdAt)],
      with: {
        answers: {
          orderBy: [desc(communityAnswers.createdAt)],
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: questions,
    }, {
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  } catch (error) {
    console.error("Community GET API Error:", error);
    return NextResponse.json({ error: "Failed to fetch community questions." }, { status: 500 });
  }
}

// POST: Add a new question or answer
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

    // Type 1: Submitting an Answer to a Question
    if (body.type === "answer" || body.questionId) {
      const { questionId, authorName, authorCity, body: answerBody, photo, isOfficialNursery, nurseryName, nurseryAvatar } = body;

      if (!questionId || !answerBody) {
        return NextResponse.json({ error: "Question ID and body are required." }, { status: 400 });
      }

      const answerId = crypto.randomUUID();
      await db.insert(communityAnswers).values({
        id: answerId,
        questionId,
        authorName: authorName || "Community Member",
        authorCity: authorCity || "Kolkata",
        body: answerBody,
        photo: photo || null,
        isOfficialNursery: Boolean(isOfficialNursery),
        nurseryName: nurseryName || null,
        nurseryAvatar: nurseryAvatar || null,
        upvotes: 0,
      });

      return NextResponse.json({
        success: true,
        answerId,
      }, {
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    }

    // Type 2: Submitting a New Question
    const { title, body: questionBody, plantName, topicId, authorName, authorCity, photo, slug } = body;

    if (!title || !questionBody) {
      return NextResponse.json({ error: "Title and question details are required." }, { status: 400 });
    }

    const questionId = crypto.randomUUID();
    const cleanSlug = slug || title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "") + `-${Date.now().toString().slice(-4)}`;

    await db.insert(communityQuestions).values({
      id: questionId,
      storeId: store.id,
      slug: cleanSlug,
      title,
      body: questionBody,
      plantName: plantName || "Houseplant",
      topicId: topicId || "yellow-leaves",
      authorName: authorName || "Plant Parent",
      authorCity: authorCity || "Kolkata",
      photo: photo || null,
      upvotes: 1,
      isApproved: true,
    });

    // Also dispatch to Consultation Leads so store admin receives it immediately in Dashboard
    try {
      await db.insert(leads).values({
        id: crypto.randomUUID(),
        storeId: store.id,
        name: `${authorName || "Customer"} (${plantName || "Plant"})`,
        phone: "Storefront Community",
        address: authorCity || "Kolkata",
        message: `[Community Clinic - ${topicId || "Plant Care"}]\nTitle: ${title}\n\n${questionBody}`,
      });
    } catch (leadErr) {
      console.warn("Lead dispatch non-fatal warning:", leadErr);
    }

    return NextResponse.json({
      success: true,
      questionId,
      slug: cleanSlug,
    }, {
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  } catch (error) {
    console.error("Community POST API Error:", error);
    return NextResponse.json({ error: "Failed to save community post." }, { status: 500 });
  }
}
