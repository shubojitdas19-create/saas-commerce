import { NextResponse } from "next/server";
import { UTApi } from "uploadthing/server";
import { db } from "@/lib/db";
import { stores } from "@repo/db";
import { eq } from "drizzle-orm";
import crypto from "crypto";
import path from "path";
import fs from "fs/promises";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return NextResponse.json({}, { status: 200, headers: CORS_HEADERS });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ storeSlug: string }> }
) {
  try {
    const { storeSlug } = await params;
    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true, slug: true },
    });

    if (!store) {
      return NextResponse.json({ success: false, error: "Store not found" }, { status: 404, headers: CORS_HEADERS });
    }

    let formData: FormData;
    try {
      formData = await req.formData();
    } catch {
      return NextResponse.json({ success: false, error: "Invalid multipart form data" }, { status: 400, headers: CORS_HEADERS });
    }
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, error: "No image file provided" }, { status: 400, headers: CORS_HEADERS });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ success: false, error: "File exceeds 5MB limit" }, { status: 400, headers: CORS_HEADERS });
    }

    // Try UploadThing first if configured
    if (process.env.UPLOADTHING_TOKEN) {
      try {
        const utapi = new UTApi();
        const uploaded = await utapi.uploadFiles(file);
        if (uploaded.data?.ufsUrl || uploaded.data?.url) {
          return NextResponse.json(
            {
              success: true,
              url: uploaded.data.ufsUrl || uploaded.data.url,
              fileName: file.name,
            },
            { status: 200, headers: CORS_HEADERS }
          );
        }
      } catch (utErr) {
        console.warn("UploadThing fallback to local storage:", utErr);
      }
    }

    // Fallback: save locally under public/uploads/personalization/[storeSlug]
    const ext = path.extname(file.name) || ".jpg";
    const safeName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
    const uploadDir = path.join(process.cwd(), "public", "uploads", "personalization", storeSlug);
    await fs.mkdir(uploadDir, { recursive: true });
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(uploadDir, safeName), buffer);

    return NextResponse.json(
      {
        success: true,
        url: `/uploads/personalization/${storeSlug}/${safeName}`,
        fileName: file.name,
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error("Storefront Upload API Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to upload personalization photo" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
