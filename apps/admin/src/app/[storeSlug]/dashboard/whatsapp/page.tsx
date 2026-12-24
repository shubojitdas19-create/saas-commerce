import { notFound } from "next/navigation";
import { fetchFast2SMSTemplatesAction, getMessagesPortalData } from "../messages/actions";
import { WhatsAppClient } from "./whatsapp-client";

export const dynamic = "force-dynamic";

export default async function WhatsAppPortalPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;
  const [data, tplRes] = await Promise.all([
    getMessagesPortalData(storeSlug),
    Promise.race([
      fetchFast2SMSTemplatesAction(storeSlug),
      new Promise<{ success: false; templates: [] }>((resolve) =>
        setTimeout(() => resolve({ success: false, templates: [] }), 2500)
      ),
    ]),
  ]);

  if (!data) {
    notFound();
  }

  return (
    <WhatsAppClient
      storeSlug={storeSlug}
      initialData={data}
      initialTemplates={tplRes.success ? tplRes.templates : []}
    />
  );
}
