import { notFound } from "next/navigation";
import { getMessagesPortalData } from "../messages/actions";
import { EmailClient } from "./email-client";

export const dynamic = "force-dynamic";

export default async function EmailInboxPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;
  const data = await getMessagesPortalData(storeSlug);

  if (!data) {
    notFound();
  }

  return <EmailClient storeSlug={storeSlug} initialData={data} />;
}
