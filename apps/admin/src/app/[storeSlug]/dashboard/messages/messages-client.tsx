"use client";

import { useState, useTransition } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Inbox,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  Reply,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  fetchFast2SMSTemplatesAction,
  sendManualWhatsAppTemplateAction,
  sendSupportEmailAction,
} from "./actions";

interface StoreMessageRow {
  id: string;
  channel: string;
  direction: string;
  fromAddress: string;
  toAddress: string;
  subject: string | null;
  body: string;
  htmlBody: string | null;
  status: string;
  orderNumber: string | null;
  createdAt: string;
}

interface PortalData {
  storeName: string;
  customFromEmail: string | null;
  supportEmail: string | null;
  whatsappNumber: string | null;
  whatsappProvider: string;
  hasResendKey: boolean;
  hasFast2SMSKey: boolean;
  messages: StoreMessageRow[];
}

export function MessagesClient({
  storeSlug,
  initialData,
}: {
  storeSlug: string;
  initialData: PortalData;
}) {
  const [activeTab, setActiveTab] = useState<"email" | "whatsapp">("email");
  const [emailFilter, setEmailFilter] = useState<"all" | "inbound" | "outbound">("all");
  const [selectedEmail, setSelectedEmail] = useState<StoreMessageRow | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);

  const [toEmail, setToEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // WhatsApp Fast2SMS states
  const [waTemplates, setWaTemplates] = useState<
    Array<{ id: string; name: string; status: string; category: string; language: string }>
  >([]);
  const [waLoaded, setWaLoaded] = useState(false);
  const [waPhone, setWaPhone] = useState("");
  const [waTemplateName, setWaTemplateName] = useState("presentique_order_confirmed_v2");
  const [waParamsText, setWaParamsText] = useState("Aarav | ORD-A1B2C3 | 1499 | ONLINE");
  const [waOrderNum, setWaOrderNum] = useState("ORD-A1B2C3");

  const emailMessages = initialData.messages.filter((m) => {
    if (m.channel !== "email") return false;
    if (emailFilter === "inbound") return m.direction === "inbound";
    if (emailFilter === "outbound") return m.direction === "outbound";
    return true;
  });

  const waMessages = initialData.messages.filter((m) => m.channel === "whatsapp");

  const handleOpenReply = (msg: StoreMessageRow) => {
    const replyTarget = msg.direction === "inbound" ? msg.fromAddress : msg.toAddress;
    setToEmail(replyTarget);
    setSubject(msg.subject?.startsWith("Re:") ? msg.subject : `Re: ${msg.subject || "Your Order"}`);
    setEmailBody(`\n\n--- Original Message ---\n${msg.body}`);
    setComposeOpen(true);
  };

  const handleSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusNotice(null);
    startTransition(async () => {
      const res = await sendSupportEmailAction(storeSlug, {
        to: toEmail,
        subject,
        body: emailBody,
      });
      if (res.success) {
        setStatusNotice(`Email sent from ${initialData.supportEmail || "support"} to ${toEmail}.`);
        setComposeOpen(false);
        setToEmail("");
        setSubject("");
        setEmailBody("");
      } else {
        setStatusNotice(`Error: ${res.error}`);
      }
    });
  };

  const handleLoadTemplates = () => {
    setStatusNotice(null);
    startTransition(async () => {
      const res = await fetchFast2SMSTemplatesAction(storeSlug);
      setWaLoaded(true);
      if (res.success) {
        setWaTemplates(res.templates);
      } else {
        setStatusNotice(`Fast2SMS Error: ${res.error}`);
      }
    });
  };

  const handleSendWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusNotice(null);
    const bodyParams = waParamsText
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean);
    startTransition(async () => {
      const res = await sendManualWhatsAppTemplateAction(storeSlug, {
        toPhone: waPhone,
        templateName: waTemplateName,
        bodyParams,
        orderNumber: waOrderNum.trim() || undefined,
      });
      if (res.success) {
        setStatusNotice(`WhatsApp template "${waTemplateName}" sent to ${waPhone}.`);
        setWaPhone("");
      } else {
        setStatusNotice(`WhatsApp Error: ${res.error}`);
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Brand Inbox &amp; WhatsApp
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Send &amp; reply to emails ({initialData.supportEmail || "not set"}) and manage Fast2SMS WhatsApp ({initialData.whatsappNumber || "not set"}) without leaving Vanij.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={activeTab === "email" ? "default" : "outline"}
            onClick={() => setActiveTab("email")}
            className="gap-2"
          >
            <Mail className="size-4" />
            Email Inbox
          </Button>
          <Button
            variant={activeTab === "whatsapp" ? "default" : "outline"}
            onClick={() => {
              setActiveTab("whatsapp");
              if (!waLoaded) handleLoadTemplates();
            }}
            className="gap-2"
          >
            <MessageCircle className="size-4" />
            Fast2SMS WhatsApp
          </Button>
        </div>
      </div>

      {statusNotice && (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-800 flex items-center gap-2">
          <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {activeTab === "email" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(["all", "inbound", "outbound"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setEmailFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize border transition ${
                    emailFilter === f
                      ? "bg-zinc-900 text-white border-zinc-900"
                      : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50"
                  }`}
                >
                  {f === "inbound" ? "Received (Inbox)" : f === "outbound" ? "Sent" : "All Emails"}
                </button>
              ))}
            </div>
            <Button onClick={() => setComposeOpen(true)} className="gap-2">
              <Send className="size-4" />
              Compose Email
            </Button>
          </div>

          {composeOpen && (
            <form
              onSubmit={handleSendEmail}
              className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900">
                  New Email from {initialData.supportEmail || "support"}
                </h2>
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="text-xs text-zinc-500 hover:text-zinc-900"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="email"
                  required
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  placeholder="Customer email (e.g. customer@gmail.com)"
                  className="px-3 py-2 rounded-lg border border-zinc-200 text-sm"
                />
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject"
                  className="px-3 py-2 rounded-lg border border-zinc-200 text-sm"
                />
              </div>
              <textarea
                required
                rows={5}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                placeholder="Write your reply or message..."
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm"
              />
              <Button type="submit" disabled={isPending} className="gap-2">
                {isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                Send Email via Resend
              </Button>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 rounded-2xl border border-zinc-200 bg-white divide-y divide-zinc-100 overflow-hidden">
              {emailMessages.length === 0 ? (
                <div className="p-8 text-center text-sm text-zinc-500 space-y-2">
                  <Inbox className="size-8 mx-auto text-zinc-300" />
                  <p>No emails logged yet.</p>
                </div>
              ) : (
                emailMessages.map((msg) => (
                  <button
                    key={msg.id}
                    onClick={() => setSelectedEmail(msg)}
                    className={`w-full text-left p-4 hover:bg-zinc-50 transition ${
                      selectedEmail?.id === msg.id ? "bg-zinc-50" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                          msg.direction === "inbound"
                            ? "bg-blue-50 text-blue-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {msg.direction === "inbound" ? "Inbox" : "Sent"}
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        {new Date(msg.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-zinc-900 truncate">
                      {msg.subject || "(No subject)"}
                    </p>
                    <p className="text-xs text-zinc-500 truncate mt-0.5">
                      {msg.direction === "inbound" ? `From: ${msg.fromAddress}` : `To: ${msg.toAddress}`}
                    </p>
                  </button>
                ))
              )}
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-zinc-200 bg-white p-6">
              {selectedEmail ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4 border-b border-zinc-100 pb-4">
                    <div>
                      <h3 className="text-lg font-bold text-zinc-900">
                        {selectedEmail.subject || "(No subject)"}
                      </h3>
                      <p className="text-xs text-zinc-500 mt-1">
                        From: <strong>{selectedEmail.fromAddress}</strong> → To:{" "}
                        <strong>{selectedEmail.toAddress}</strong>
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenReply(selectedEmail)}
                      className="gap-1.5"
                    >
                      <Reply className="size-3.5" />
                      Reply
                    </Button>
                  </div>
                  <div className="text-sm text-zinc-700 whitespace-pre-line leading-relaxed">
                    {selectedEmail.body}
                  </div>
                </div>
              ) : (
                <div className="h-64 flex flex-col items-center justify-center text-sm text-zinc-400">
                  <Mail className="size-8 mb-2 text-zinc-300" />
                  Select an email thread to read or reply
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Fast2SMS WhatsApp Business API ({initialData.whatsappNumber || "Not connected"})
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Trigger approved Meta templates or open your live Fast2SMS chat inbox directly.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleLoadTemplates} disabled={isPending} className="gap-1.5">
                <RefreshCw className={`size-3.5 ${isPending ? "animate-spin" : ""}`} />
                Sync Meta Templates
              </Button>
              <a
                href="https://www.fast2sms.com/app/whatsapp/live-chat"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                Open Fast2SMS Live Chat
                <ExternalLink className="size-3.5" />
              </a>
            </div>
          </div>

          {waTemplates.length > 0 && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-semibold text-zinc-900">Meta Template Approval Status</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {waTemplates.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setWaTemplateName(t.name)}
                    className={`p-3 rounded-xl border text-left transition ${
                      waTemplateName === t.name
                        ? "border-emerald-600 bg-emerald-50/40"
                        : "border-zinc-200 hover:bg-zinc-50"
                    }`}
                  >
                    <p className="text-xs font-bold text-zinc-900 truncate">{t.name}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-[10px] text-zinc-500">{t.category}</span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          t.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={handleSendWhatsApp}
            className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4"
          >
            <h3 className="text-sm font-semibold text-zinc-900">Send WhatsApp Template Message</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="tel"
                required
                value={waPhone}
                onChange={(e) => setWaPhone(e.target.value)}
                placeholder="Customer Mobile (e.g. 9876543210)"
                className="px-3 py-2 rounded-lg border border-zinc-200 text-sm"
              />
              <input
                type="text"
                required
                value={waTemplateName}
                onChange={(e) => setWaTemplateName(e.target.value)}
                placeholder="Template Name"
                className="px-3 py-2 rounded-lg border border-zinc-200 text-sm"
              />
              <input
                type="text"
                value={waOrderNum}
                onChange={(e) => setWaOrderNum(e.target.value)}
                placeholder="Order Number (for URL button)"
                className="px-3 py-2 rounded-lg border border-zinc-200 text-sm"
              />
            </div>
            <input
              type="text"
              required
              value={waParamsText}
              onChange={(e) => setWaParamsText(e.target.value)}
              placeholder="Variables separated by | (e.g. Aarav | ORD-123 | 1499 | ONLINE)"
              className="w-full px-3 py-2 rounded-lg border border-zinc-200 text-sm"
            />
            <Button type="submit" disabled={isPending} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
              {isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              Send via Fast2SMS WhatsApp
            </Button>
          </form>

          <div className="rounded-2xl border border-zinc-200 bg-white divide-y divide-zinc-100">
            <div className="px-5 py-3 text-xs font-semibold text-zinc-500 uppercase">
              Recent WhatsApp Activity ({waMessages.length})
            </div>
            {waMessages.length === 0 ? (
              <div className="p-6 text-sm text-zinc-500 text-center">No WhatsApp logs yet.</div>
            ) : (
              waMessages.map((m) => (
                <div key={m.id} className="p-4 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-zinc-900">
                      {m.direction === "inbound" ? `From ${m.fromAddress}` : `To ${m.toAddress}`} •{" "}
                      <span className="text-zinc-500 font-normal">{m.subject}</span>
                    </p>
                    <p className="text-xs text-zinc-600 mt-1">{m.body}</p>
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                      m.status === "failed"
                        ? "bg-red-50 text-red-700"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {m.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
