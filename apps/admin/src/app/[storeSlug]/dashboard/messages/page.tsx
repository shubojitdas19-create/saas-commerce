import { redirect } from "next/navigation";

export default async function LegacyMessagesRedirect({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;
  redirect(`/${storeSlug}/dashboard/email`);
}
