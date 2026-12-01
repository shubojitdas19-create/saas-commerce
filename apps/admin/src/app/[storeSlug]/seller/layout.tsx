import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { stores, users, sellers } from "@repo/db";
import { eq, and } from "drizzle-orm";
import type { Metadata } from "next";
import { SellerSidebar } from "./sidebar";
import NextTopLoader from "nextjs-toploader";
import { Toaster } from "sonner";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}): Promise<Metadata> {
  const { storeSlug } = await params;
  return {
    title: `Vendor Portal · ${storeSlug} | Vanij`,
    description: "Seller & Partner Nursery Management Portal on Vanij Cloud.",
  };
}

export default async function SellerLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;

  // 1. Authenticate session
  const cookieStore = await cookies();
  const userId = cookieStore.get("tenant_session")?.value;

  if (!userId) redirect(`/${storeSlug}/login`);

  const store = await db.query.stores.findFirst({
    where: eq(stores.slug, storeSlug),
  });

  if (!store) redirect(`/${storeSlug}/login`);

  const user = await db.query.users.findFirst({
    where: and(eq(users.id, userId), eq(users.storeId, store.id)),
  });

  if (!user) redirect(`/${storeSlug}/login`);

  // 2. Resolve Seller profile
  let sellerRecord = await db.query.sellers.findFirst({
    where: and(eq(sellers.storeId, store.id), eq(sellers.userId, user.id)),
  });

  // If logged in as tenant_admin, allow inspecting vendor workspace
  if (!sellerRecord && user.role === "tenant_admin") {
    sellerRecord = await db.query.sellers.findFirst({
      where: eq(sellers.storeId, store.id),
    });
  }

  const sellerName = sellerRecord?.name || `${store.name} Partner`;
  const sellerSlug = sellerRecord?.slug || "partner";

  return (
    <div className="min-h-screen bg-zinc-50 flex">
      <NextTopLoader color="#9333ea" showSpinner={false} />
      <Toaster richColors position="bottom-right" />

      <SellerSidebar
        storeSlug={storeSlug}
        storeName={store.name}
        sellerName={sellerName}
        sellerSlug={sellerSlug}
      />

      <main className="flex-1 flex flex-col min-w-0 lg:pl-[250px] pt-16 pb-20 lg:pt-0 lg:pb-0">
        <div className="flex-1 w-full p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
