"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  Copy,
  CopyPlus,
  ExternalLink,
  Eye,
  FilePlus2,
  FileText,
  Info,
  Link2,
  Loader2,
  MessageCircle,
  MessageSquarePlus,
  Package,
  PencilLine,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createFast2SMSTemplateAction,
  fetchFast2SMSTemplatesAction,
  sendManualWhatsAppTemplateAction,
  sendWhatsAppTextReplyAction,
} from "../messages/actions";

interface StoreMessageRow {
  id: string;
  channel: string;
  direction: string;
  fromAddress: string;
  toAddress: string;
  subject: string | null;
  body: string;
  status: string;
  orderNumber: string | null;
  createdAt: string;
}

interface TemplateComponent {
  type?: string;
  format?: string;
  text?: string;
  example?: {
    body_text?: string[][];
    header_text?: string[];
  };
  buttons?: Array<{
    type?: string;
    text?: string;
    url?: string;
  }>;
}

interface TemplateRow {
  id: string;
  name: string;
  status: string;
  category: string;
  language: string;
  headerText?: string | null;
  bodyText?: string | null;
  footerText?: string | null;
  buttonText?: string | null;
  components?: TemplateComponent[];
}

type ChatFilter = "all" | "inbound" | "orders";
type TemplateFilter = "ALL" | "APPROVED" | "PENDING" | "REJECTED";

const AVATAR_PALETTES = [
  "bg-emerald-100 text-emerald-800 ring-emerald-200/80",
  "bg-teal-100 text-teal-800 ring-teal-200/80",
  "bg-sky-100 text-sky-800 ring-sky-200/80",
  "bg-indigo-100 text-indigo-800 ring-indigo-200/80",
  "bg-amber-100 text-amber-800 ring-amber-200/80",
  "bg-rose-100 text-rose-800 ring-rose-200/80",
];

const QUICK_REPLIES = [
  {
    label: "Thanks!",
    text: "Hi! Thank you for contacting us. How can we help you today?",
  },
  {
    label: "Order Preparing",
    text: "Your order is currently being prepared. We'll share the tracking link as soon as it's dispatched!",
  },
  {
    label: "Ask Order #",
    text: "Could you please share your Order ID so we can check the status for you right away?",
  },
];

const BUILDER_PRESETS = [
  {
    label: "Order Confirmed",
    name: "order_confirmed_update",
    category: "UTILITY" as const,
    header: "Order Confirmed",
    body: "Hi {{1}}, thank you for your order {{2}}! We have received your confirmation and started preparing your items.",
    samples: ["Aarav", "ORD-12345"],
    footer: "Thank you for shopping with us",
    btnText: "View Order",
    btnUrl: "https://www.presentique.in/order-confirmation/{{1}}",
    btnEx: "https://www.presentique.in/order-confirmation/ORD-12345",
  },
  {
    label: "Order Shipped",
    name: "order_dispatched_update",
    category: "UTILITY" as const,
    header: "Your Order is on the Way",
    body: "Hi {{1}}, great news! Your order {{2}} has been dispatched and will reach you soon.",
    samples: ["Aarav", "ORD-12345"],
    footer: "Track your delivery anytime",
    btnText: "Track Order",
    btnUrl: "https://www.presentique.in/order-confirmation/{{1}}",
    btnEx: "https://www.presentique.in/order-confirmation/ORD-12345",
  },
  {
    label: "Payment Receipt",
    name: "payment_receipt_update",
    category: "UTILITY" as const,
    header: "Payment Received",
    body: "Hi {{1}}, we have received your payment of Rs. {{2}} for order {{3}}. Thank you!",
    samples: ["Aarav", "1499", "ORD-12345"],
    footer: "Official payment receipt",
    btnText: "View Receipt",
    btnUrl: "https://www.presentique.in/order-confirmation/{{1}}",
    btnEx: "https://www.presentique.in/order-confirmation/ORD-12345",
  },
  {
    label: "Special Offer",
    name: "festive_discount_offer",
    category: "MARKETING" as const,
    header: "Special Offer Just for You",
    body: "Hi {{1}}, enjoy {{2}} OFF on our new collection this week! Use code {{3}} at checkout.",
    samples: ["Aarav", "20%", "SAVE20"],
    footer: "Limited time offer",
    btnText: "Shop Now",
    btnUrl: "https://www.presentique.in",
    btnEx: "https://www.presentique.in",
  },
];

function getAvatarPalette(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
}

function getPhoneBadgeText(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 2 ? digits.slice(-2) : "WA";
}

function WhatsAppGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="currentColor">
      <path d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.9 2.1 7L3.5 29l6.4-1.6c2 1.1 4 1.6 6.1 1.6 7.2 0 13-5.7 13-12.8S23.2 3 16 3zm7.5 18.2c-.3.9-1.8 1.6-2.5 1.7-.7.1-1.5.2-4.7-1.1-4-1.6-6.5-5.6-6.7-5.9-.2-.3-1.6-2.1-1.6-4s1-2.8 1.4-3.2c.4-.4.8-.5 1.1-.5h.8c.3 0 .6-.1.9.7.3.8 1.1 2.7 1.2 2.9.1.2.2.4 0 .7-.1.3-.2.4-.4.7-.2.2-.4.5-.6.7-.2.2-.4.4-.2.8.2.4 1 1.7 2.2 2.7 1.5 1.3 2.7 1.7 3.1 1.9.4.2.6.1.9-.1.2-.3 1-1.2 1.3-1.6.3-.4.5-.3.9-.2.4.1 2.3 1.1 2.7 1.3.4.2.7.3.8.5.1.2.1 1.1-.2 2z" />
    </svg>
  );
}

function formatListTime(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) {
    return "Yesterday";
  }
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function formatDateDivider(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: d.getFullYear() === now.getFullYear() ? undefined : "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function extractVariables(text: string): number[] {
  const matches = Array.from(text.matchAll(/\{\{(\d+)\}\}/g)).map((m) =>
    Number(m[1])
  );
  const unique = Array.from(new Set(matches)).filter((n) => n > 0);
  unique.sort((a, b) => a - b);
  return unique;
}

function renderPreviewBody(body: string, sampleMap: Record<number, string>) {
  return body.replace(/\{\{(\d+)\}\}/g, (match, indexStr) => {
    const idx = Number(indexStr);
    const val = sampleMap[idx]?.trim();
    return val ? val : match;
  });
}

function extractTemplatePreview(tpl: TemplateRow) {
  const comps = Array.isArray(tpl.components) ? tpl.components : [];
  const headerComp = comps.find((c) => c.type?.toUpperCase() === "HEADER");
  const bodyComp = comps.find((c) => c.type?.toUpperCase() === "BODY");
  const footerComp = comps.find((c) => c.type?.toUpperCase() === "FOOTER");
  const buttonsComp = comps.find((c) => c.type?.toUpperCase() === "BUTTONS");

  const header = tpl.headerText || headerComp?.text || "";
  const body = tpl.bodyText || bodyComp?.text || "";
  const footer = tpl.footerText || footerComp?.text || "";
  const firstBtn = buttonsComp?.buttons?.[0];
  const buttonText = tpl.buttonText || firstBtn?.text || "";
  const buttonUrl = firstBtn?.url || "";
  const sampleValues = bodyComp?.example?.body_text?.[0] || [];

  return {
    hasContent: Boolean(body || header),
    header,
    body,
    footer,
    buttonText,
    buttonUrl,
    sampleValues,
  };
}

function TemplateStatusBadge({ status }: { status: string }) {
  const upper = status.toUpperCase();
  const cfg =
    upper === "APPROVED"
      ? {
          wrap: "bg-emerald-50 text-emerald-700 ring-emerald-200/80",
          dot: "bg-emerald-500",
        }
      : upper === "REJECTED"
        ? {
            wrap: "bg-rose-50 text-rose-700 ring-rose-200/80",
            dot: "bg-rose-500",
          }
        : {
            wrap: "bg-amber-50 text-amber-800 ring-amber-200/80",
            dot: "bg-amber-500",
          };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ring-1 ring-inset shrink-0 ${cfg.wrap}`}
    >
      <span className={`size-1.5 rounded-full ${cfg.dot}`} />
      {upper}
    </span>
  );
}

function WhatsAppPhoneMockup({
  storeName,
  header,
  body,
  footer,
  buttonText,
  emptyFallback,
}: {
  storeName: string;
  header?: string;
  body?: string;
  footer?: string;
  buttonText?: string;
  emptyFallback?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm flex flex-col bg-white">
      {/* Authentic WhatsApp Top Bar */}
      <div className="px-4 py-3 bg-[#075E54] text-white flex items-center gap-2.5 shrink-0">
        <div className="size-8 rounded-full bg-white/20 flex items-center justify-center text-xs font-bold shrink-0">
          {storeName.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="text-xs font-bold truncate">{storeName}</p>
            <CheckCircle2 className="size-3.5 text-emerald-300 shrink-0" />
          </div>
          <p className="text-[10px] text-emerald-100/90 truncate">
            Official Business Account
          </p>
        </div>
      </div>

      {/* Message Bubble Canvas */}
      <div className="wa-wallpaper p-4 sm:p-5 min-h-[260px] flex flex-col justify-center">
        <div className="flex justify-center mb-3">
          <span className="px-2.5 py-0.5 rounded-full bg-white/90 text-[10px] font-semibold text-slate-500 shadow-2xs">
            Today
          </span>
        </div>

        <div className="wa-pop-in bg-white rounded-2xl rounded-tl-sm p-3.5 shadow-sm max-w-[320px] w-full mx-auto space-y-1.5">
          {header && (
            <p className="text-[13px] font-bold text-slate-900 leading-snug">
              {header}
            </p>
          )}
          {body ? (
            <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed break-words">
              {body}
            </p>
          ) : (
            emptyFallback || (
              <p className="text-xs text-slate-400 italic">
                Start typing your message body to see it here...
              </p>
            )
          )}
          {footer && (
            <p className="text-[11px] text-slate-400 pt-0.5">{footer}</p>
          )}
          <div className="flex items-center justify-end gap-1 pt-0.5">
            <span className="text-[10px] text-slate-400">12:00 PM</span>
            <CheckCheck className="size-3 text-sky-500" />
          </div>
          {buttonText && (
            <div className="pt-2 mt-1 border-t border-slate-100 flex items-center justify-center gap-1.5 text-xs font-semibold text-sky-600">
              <ExternalLink className="size-3.5" />
              <span>{buttonText}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function WhatsAppClient({
  storeSlug,
  initialData,
  initialTemplates,
}: {
  storeSlug: string;
  initialData: {
    storeName: string;
    whatsappNumber: string | null;
    messages: StoreMessageRow[];
  };
  initialTemplates: TemplateRow[];
}) {
  const router = useRouter();
  const activeWaNumber = initialData.whatsappNumber || "+91 92663 00636";

  // Top-level Navigation
  const [tab, setTab] = useState<"chats" | "templates">("chats");
  const [templates, setTemplates] = useState<TemplateRow[]>(initialTemplates);

  // Templates Sub-View State (Library vs Guided Builder)
  const [templateView, setTemplateView] = useState<"library" | "builder">(
    "library"
  );
  const [templateFilter, setTemplateFilter] = useState<TemplateFilter>("ALL");
  const [templateSearch, setTemplateSearch] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(
    initialTemplates[0]?.id || null
  );
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);

  // Chat List & Active Thread State
  const [selectedPhone, setSelectedPhone] = useState<string | null>(null);
  const [isNewChat, setIsNewChat] = useState(false);
  const [search, setSearch] = useState("");
  const [chatFilter, setChatFilter] = useState<ChatFilter>("all");
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Toast Feedback & Transition
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Chat Composer State
  const [replyMode, setReplyMode] = useState<"text" | "template">("template");
  const [textReply, setTextReply] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [tplName, setTplName] = useState(
    initialTemplates.find((t) => t.status === "APPROVED")?.name ||
      initialTemplates[0]?.name ||
      "presentique_order_confirmed_v2"
  );
  const [tplParams, setTplParams] = useState("2000");
  const [tplOrderNum, setTplOrderNum] = useState("");

  // Guided Template Builder State
  const [builderMobileTab, setBuilderMobileTab] = useState<"edit" | "preview">(
    "edit"
  );
  const [cName, setCName] = useState("");
  const [cCategory, setCCategory] = useState<"UTILITY" | "MARKETING">(
    "UTILITY"
  );
  const [enableHeader, setEnableHeader] = useState(true);
  const [cHeader, setCHeader] = useState(
    `Order Update - ${initialData.storeName}`
  );
  const [cBody, setCBody] = useState(
    `Hi {{1}}, your ${initialData.storeName} order {{2}} update is ready.`
  );
  const [sampleMap, setSampleMap] = useState<Record<number, string>>({
    1: "Aarav",
    2: "ORD-12345",
  });
  const [enableFooter, setEnableFooter] = useState(true);
  const [cFooter, setCFooter] = useState(
    `${initialData.storeName} • Official Store`
  );
  const [enableButton, setEnableButton] = useState(true);
  const [cBtnText, setCBtnText] = useState("Track Order");
  const [cBtnUrl, setCBtnUrl] = useState(
    "https://www.presentique.in/order-confirmation/{{1}}"
  );
  const [cBtnEx, setCBtnEx] = useState(
    "https://www.presentique.in/order-confirmation/ORD-12345"
  );

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const newPhoneInputRef = useRef<HTMLInputElement | null>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const waMessages = useMemo(
    () => initialData.messages.filter((m) => m.channel === "whatsapp"),
    [initialData.messages]
  );

  const allConversations = useMemo(() => {
    const map = new Map<string, StoreMessageRow[]>();
    for (const m of waMessages) {
      const peer = m.direction === "inbound" ? m.fromAddress : m.toAddress;
      const list = map.get(peer) || [];
      list.push(m);
      map.set(peer, list);
    }
    return Array.from(map.entries())
      .map(([phone, msgs]) => {
        const sorted = [...msgs].sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        const hasInbound = sorted.some((m) => m.direction === "inbound");
        const latestOrder =
          [...sorted].reverse().find((m) => m.orderNumber)?.orderNumber || null;
        return {
          phone,
          msgs: sorted,
          latest: sorted[sorted.length - 1],
          hasInbound,
          latestOrder,
        };
      })
      .sort(
        (a, b) =>
          new Date(b.latest.createdAt).getTime() -
          new Date(a.latest.createdAt).getTime()
      );
  }, [waMessages]);

  const conversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allConversations.filter((c) => {
      if (chatFilter === "inbound" && !c.hasInbound) return false;
      if (chatFilter === "orders" && !c.latestOrder) return false;
      if (!q) return true;
      return (
        c.phone.toLowerCase().includes(q) ||
        c.latest.body.toLowerCase().includes(q) ||
        (c.latestOrder || "").toLowerCase().includes(q)
      );
    });
  }, [allConversations, chatFilter, search]);

  const activeConvo = useMemo(
    () => allConversations.find((c) => c.phone === selectedPhone) || null,
    [allConversations, selectedPhone]
  );

  // Meta 24-Hour Customer Service Window (auto-opens on inbound reply, auto-closes after 24h)
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  const window24h = useMemo(() => {
    if (!activeConvo || isNewChat) {
      return { isOpen: false, remainingLabel: null as string | null };
    }
    const inboundMsgs = activeConvo.msgs.filter((m) => m.direction === "inbound");
    if (inboundMsgs.length === 0) {
      return { isOpen: false, remainingLabel: null as string | null };
    }
    const latestInbound = inboundMsgs[inboundMsgs.length - 1];
    const expiresAt = new Date(latestInbound.createdAt).getTime() + 24 * 60 * 60 * 1000;
    const diff = expiresAt - nowMs;
    if (diff <= 0) {
      return { isOpen: false, remainingLabel: null as string | null };
    }
    const hrs = Math.floor(diff / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return {
      isOpen: true,
      remainingLabel: hrs > 0 ? `${hrs}h ${mins}m left` : `${Math.max(1, mins)}m left`,
    };
  }, [activeConvo, isNewChat, nowMs]);

  useEffect(() => {
    if (isNewChat || !window24h.isOpen) {
      setReplyMode("template");
    } else {
      setReplyMode("text");
    }
  }, [selectedPhone, isNewChat, window24h.isOpen]);

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    return templates.filter((t) => {
      const s = t.status.toUpperCase();
      if (templateFilter === "APPROVED" && s !== "APPROVED") return false;
      if (templateFilter === "REJECTED" && s !== "REJECTED") return false;
      if (templateFilter === "PENDING" && (s === "APPROVED" || s === "REJECTED"))
        return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q)
      );
    });
  }, [templates, templateFilter, templateSearch]);

  const selectedTemplate = useMemo(
    () =>
      templates.find((t) => t.id === selectedTemplateId) ||
      filteredTemplates[0] ||
      null,
    [templates, selectedTemplateId, filteredTemplates]
  );

  const selectedTemplatePreview = useMemo(
    () => (selectedTemplate ? extractTemplatePreview(selectedTemplate) : null),
    [selectedTemplate]
  );

  const detectedVariables = useMemo(() => extractVariables(cBody), [cBody]);
  const normalizedSlugPreview = useMemo(
    () =>
      cName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, "_")
        .replace(/^_+|_+$/g, ""),
    [cName]
  );
  const builderPreviewBody = useMemo(
    () => renderPreviewBody(cBody, sampleMap),
    [cBody, sampleMap]
  );

  const isCanvasOpenOnMobile = Boolean(selectedPhone || isNewChat);

  // Auto-dismiss success notices after 5s
  useEffect(() => {
    if (!notice || notice.type === "error") return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  // Auto-scroll chat canvas
  useEffect(() => {
    if (activeConvo) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeConvo?.phone, activeConvo?.msgs.length]);

  // Focus phone input when starting a new chat
  useEffect(() => {
    if (isNewChat) {
      setTimeout(() => newPhoneInputRef.current?.focus(), 80);
    }
  }, [isNewChat]);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(text);
      setTimeout(() => setCopiedText(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleRefresh = () => {
    startTransition(() => {
      router.refresh();
    });
  };

  const openNewChat = () => {
    setTab("chats");
    setSelectedPhone(null);
    setIsNewChat(true);
    setNewPhone("");
  };

  const selectConversation = (phone: string) => {
    setSelectedPhone(phone);
    setIsNewChat(false);
  };

  const handleBackToList = () => {
    setSelectedPhone(null);
    setIsNewChat(false);
  };

  const handleSelectTemplate = (tpl: TemplateRow) => {
    setSelectedTemplateId(tpl.id);
    setMobilePreviewOpen(true);
  };

  const handleUseTemplateInChat = (templateName: string) => {
    setTplName(templateName);
    setReplyMode("template");
    setMobilePreviewOpen(false);
    setTab("chats");
    if (!selectedPhone) {
      setIsNewChat(true);
    }
  };

  const handleDuplicateToBuilder = (tpl: TemplateRow) => {
    const info = extractTemplatePreview(tpl);
    setCName(`${tpl.name}_copy`);
    setCCategory(
      tpl.category.toUpperCase() === "MARKETING" ? "MARKETING" : "UTILITY"
    );
    if (info.header) {
      setEnableHeader(true);
      setCHeader(info.header);
    }
    if (info.body) {
      setCBody(info.body);
      const nextSamples: Record<number, string> = {};
      info.sampleValues.forEach((v, idx) => {
        nextSamples[idx + 1] = v;
      });
      if (Object.keys(nextSamples).length > 0) setSampleMap(nextSamples);
    }
    if (info.footer) {
      setEnableFooter(true);
      setCFooter(info.footer);
    }
    if (info.buttonText) {
      setEnableButton(true);
      setCBtnText(info.buttonText);
      if (info.buttonUrl) setCBtnUrl(info.buttonUrl);
    }
    setMobilePreviewOpen(false);
    setTemplateView("builder");
    setBuilderMobileTab("edit");
  };

  const applyPreset = (preset: (typeof BUILDER_PRESETS)[number]) => {
    setCName(preset.name);
    setCCategory(preset.category);
    setEnableHeader(true);
    setCHeader(preset.header);
    setCBody(preset.body);
    const nextSamples: Record<number, string> = {};
    preset.samples.forEach((v, i) => {
      nextSamples[i + 1] = v;
    });
    setSampleMap(nextSamples);
    setEnableFooter(true);
    setCFooter(preset.footer);
    setEnableButton(true);
    setCBtnText(preset.btnText);
    setCBtnUrl(preset.btnUrl);
    setCBtnEx(preset.btnEx);
  };

  const insertNextVariable = () => {
    const nextNum =
      detectedVariables.length > 0
        ? Math.max(...detectedVariables) + 1
        : 1;
    const token = `{{${nextNum}}}`;
    const el = bodyTextareaRef.current;
    if (el) {
      const start = el.selectionStart ?? cBody.length;
      const end = el.selectionEnd ?? cBody.length;
      const updated = cBody.slice(0, start) + token + cBody.slice(end);
      setCBody(updated);
      setTimeout(() => {
        el.focus();
        el.setSelectionRange(start + token.length, start + token.length);
      }, 20);
    } else {
      setCBody((prev) => `${prev} ${token}`);
    }
    setSampleMap((prev) => ({
      ...prev,
      [nextNum]: prev[nextNum] || `Sample ${nextNum}`,
    }));
  };

  const handleSyncTemplates = () => {
    setNotice(null);
    startTransition(async () => {
      const res = await fetchFast2SMSTemplatesAction(storeSlug);
      if (res.success) {
        setTemplates(res.templates);
        setNotice({
          type: "success",
          text: `Synced ${res.templates.length} Meta templates.`,
        });
      } else {
        setNotice({
          type: "error",
          text: res.error || "Failed to sync templates.",
        });
      }
    });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const targetPhone = selectedPhone || newPhone.trim();
    if (!targetPhone) return;
    setNotice(null);

    startTransition(async () => {
      if (replyMode === "text") {
        if (!textReply.trim()) return;
        const res = await sendWhatsAppTextReplyAction(storeSlug, {
          toPhone: targetPhone,
          text: textReply.trim(),
        });
        if (res.success) {
          setTextReply("");
          setSelectedPhone(targetPhone);
          setIsNewChat(false);
          setNotice({
            type: "success",
            text: `Message sent to ${targetPhone}`,
          });
          router.refresh();
        } else {
          setNotice({
            type: "error",
            text: res.error || "Failed to send WhatsApp message.",
          });
        }
      } else {
        const bodyParams = tplParams
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean);
        const res = await sendManualWhatsAppTemplateAction(storeSlug, {
          toPhone: targetPhone,
          templateName: tplName,
          bodyParams,
          orderNumber: tplOrderNum.trim() || undefined,
        });
        if (res.success) {
          setSelectedPhone(targetPhone);
          setIsNewChat(false);
          setNotice({
            type: "success",
            text: `Template "${tplName}" sent to ${targetPhone}`,
          });
          router.refresh();
        } else {
          setNotice({
            type: "error",
            text: res.error || "Failed to send template message.",
          });
        }
      }
    });
  };

  const handleCreateTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!normalizedSlugPreview || !cBody.trim()) return;
    setNotice(null);

    const orderedSamples = detectedVariables.map(
      (n) => sampleMap[n]?.trim() || `Sample${n}`
    );

    startTransition(async () => {
      const res = await createFast2SMSTemplateAction(storeSlug, {
        name: normalizedSlugPreview,
        category: cCategory,
        headerText: enableHeader ? cHeader.trim() : "",
        bodyText: cBody.trim(),
        sampleValues: orderedSamples,
        footerText: enableFooter ? cFooter.trim() : "",
        buttonText: enableButton ? cBtnText.trim() : "",
        buttonUrl: enableButton ? cBtnUrl.trim() : "",
        buttonExample: enableButton ? cBtnEx.trim() : "",
      });
      if (res.success) {
        setNotice({
          type: "success",
          text: `Template "${normalizedSlugPreview}" submitted to Meta (${res.status})!`,
        });
        setCName("");
        setTemplateView("library");
        const synced = await fetchFast2SMSTemplatesAction(storeSlug);
        if (synced.success) {
          setTemplates(synced.templates);
          if (synced.templates[0]) setSelectedTemplateId(synced.templates[0].id);
        }
      } else {
        setNotice({
          type: "error",
          text: res.error || "Failed to submit template.",
        });
      }
    });
  };

  return (
    <div className="relative flex flex-col h-[calc(100dvh-9.5rem)] lg:h-[calc(100dvh-2.75rem)] min-h-[500px] rounded-2xl border border-slate-200/90 bg-white shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
      <style>{`
        @keyframes waFadeIn {
          from { opacity: 0; transform: translateY(5px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes waPopIn {
          from { opacity: 0; transform: scale(0.97) translateY(6px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .wa-fade-in {
          animation: waFadeIn 200ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .wa-pop-in {
          animation: waPopIn 220ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .wa-wallpaper {
          background-color: #EFEAE2;
          background-image: radial-gradient(rgba(15, 23, 42, 0.055) 1px, transparent 1px);
          background-size: 18px 18px;
        }
      `}</style>

      {/* Toast Notification Banner */}
      {notice && (
        <div
          className={`wa-fade-in px-4 py-2.5 text-xs sm:text-sm flex items-center justify-between gap-3 border-b shrink-0 ${
            notice.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-900"
              : "bg-emerald-50 border-emerald-200 text-emerald-900"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {notice.type === "error" ? (
              <AlertCircle className="size-4 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
            )}
            <span className="truncate font-medium">{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-semibold opacity-70 hover:opacity-100 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Unified Top Header (Hidden on mobile while inside an active chat) */}
      <header
        className={`${
          tab === "chats" && isCanvasOpenOnMobile ? "hidden lg:block" : "block"
        } border-b border-slate-200/80 bg-gradient-to-b from-emerald-50/55 via-white to-white shrink-0`}
      >
        {/* Row 1: Identity + Primary Actions (Zero Truncation on Mobile) */}
        <div className="px-3.5 sm:px-5 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 rounded-xl bg-[#25D366] text-white flex items-center justify-center shadow-sm shadow-emerald-500/25 shrink-0">
              <WhatsAppGlyph className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
                  WhatsApp
                </h1>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/80 text-[10px] font-semibold leading-none shrink-0">
                  <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(activeWaNumber)}
                title="Copy WhatsApp Business number"
                className="group flex items-center gap-1 text-[11px] text-slate-500 hover:text-emerald-700 transition"
              >
                <span className="truncate max-w-[140px] sm:max-w-[240px]">
                  {activeWaNumber}
                </span>
                {copiedText === activeWaNumber ? (
                  <Check className="size-3 text-emerald-600 shrink-0" />
                ) : (
                  <Copy className="size-2.5 opacity-50 group-hover:opacity-100 shrink-0 transition" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRefresh}
              disabled={isPending}
              title="Refresh"
              className="size-8 sm:size-9 p-0 rounded-full text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition active:scale-95"
            >
              <RefreshCw
                className={`size-4 ${isPending ? "animate-spin text-emerald-600" : ""}`}
              />
            </Button>

            <a
              href="https://www.fast2sms.com/app/whatsapp/live-chat"
              target="_blank"
              rel="noreferrer"
              title="Open Fast2SMS Live Chat"
              className="hidden sm:inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full border border-slate-200/90 bg-white text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-700 hover:bg-emerald-50/50 transition"
            >
              <ExternalLink className="size-3.5" />
              <span>Live Chat</span>
            </a>

            <Button
              size="sm"
              onClick={openNewChat}
              className="h-8 sm:h-9 px-3 sm:px-4 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white gap-1.5 font-semibold text-xs shadow-sm shadow-emerald-500/25 transition active:scale-95"
            >
              <MessageSquarePlus className="size-3.5" />
              <span>New</span>
              <span className="hidden sm:inline">Chat</span>
            </Button>
          </div>
        </div>

        {/* Row 2: Main Mode Switcher (Chats / Templates) + Mobile Live Chat Shortcut */}
        <div className="px-3.5 sm:px-5 pb-3 flex items-center justify-between gap-2">
          <div className="inline-flex items-center p-1 rounded-full bg-slate-100/90 border border-slate-200/60">
            <button
              type="button"
              onClick={() => setTab("chats")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                tab === "chats"
                  ? "bg-white text-emerald-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <MessageCircle className="size-3.5" />
              <span>Chats</span>
              <span
                className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded-full leading-none ${
                  tab === "chats"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200/80 text-slate-600"
                }`}
              >
                {allConversations.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab("templates")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                tab === "templates"
                  ? "bg-white text-emerald-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileText className="size-3.5" />
              <span>Templates</span>
              <span
                className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded-full leading-none ${
                  tab === "templates"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200/80 text-slate-600"
                }`}
              >
                {templates.length}
              </span>
            </button>
          </div>

          <a
            href="https://www.fast2sms.com/app/whatsapp/live-chat"
            target="_blank"
            rel="noreferrer"
            className="sm:hidden inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline shrink-0"
          >
            <span>Fast2SMS</span>
            <ExternalLink className="size-3" />
          </a>

          <span className="hidden sm:inline-block text-[11px] font-medium text-slate-400">
            Powered by Fast2SMS • {initialData.storeName}
          </span>
        </div>
      </header>

      {/* ========================= CHATS TAB ========================= */}
      {tab === "chats" ? (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Left Pane: Chat List */}
          <section
            className={`${
              isCanvasOpenOnMobile ? "hidden lg:flex" : "flex"
            } flex-col w-full lg:w-[340px] xl:w-[380px] lg:border-r border-slate-200/80 bg-white shrink-0 min-h-0`}
          >
            <div className="p-3 border-b border-slate-100 space-y-2.5 bg-slate-50/40 shrink-0">
              <div className="flex items-center gap-2 bg-white focus-within:ring-2 focus-within:ring-emerald-500/20 border border-slate-200/90 focus-within:border-emerald-400 rounded-xl px-3 h-9 transition-all">
                <Search className="size-3.5 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search phone, message, order #..."
                  className="w-full bg-transparent text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="p-0.5 rounded-full text-slate-400 hover:text-slate-700"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                {(
                  [
                    { id: "all", label: "All Chats" },
                    { id: "inbound", label: "Replies" },
                    { id: "orders", label: "Orders" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setChatFilter(f.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition ${
                      chatFilter === f.id
                        ? "bg-emerald-600 text-white shadow-2xs"
                        : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 pb-20 lg:pb-4">
              {conversations.length === 0 ? (
                <div className="wa-fade-in h-full flex flex-col items-center justify-center p-8 text-center">
                  <div className="size-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 ring-1 ring-emerald-100">
                    <MessageCircle className="size-5" />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">
                    {search ? "No matching chats" : "No WhatsApp chats yet"}
                  </p>
                  <p className="text-xs text-slate-400 mt-1 max-w-[220px]">
                    {search
                      ? "Try searching another phone number or keyword."
                      : "Start a new conversation or send an order update template."}
                  </p>
                  <Button
                    size="sm"
                    onClick={openNewChat}
                    className="mt-4 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs px-4 gap-1.5"
                  >
                    <MessageSquarePlus className="size-3.5" />
                    Start New Chat
                  </Button>
                </div>
              ) : (
                conversations.map((c) => {
                  const active = selectedPhone === c.phone && !isNewChat;
                  const isOut = c.latest.direction === "outbound";
                  return (
                    <button
                      key={c.phone}
                      type="button"
                      onClick={() => selectConversation(c.phone)}
                      className={`group relative w-full text-left px-3.5 py-3 flex items-center gap-3 transition-colors ${
                        active
                          ? "bg-emerald-50/75"
                          : "bg-white hover:bg-slate-50/90"
                      }`}
                    >
                      <span
                        className={`absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-gradient-to-b from-emerald-500 to-teal-600 transition-all ${
                          active
                            ? "opacity-100 scale-y-100"
                            : "opacity-0 scale-y-50 group-hover:opacity-30"
                        }`}
                      />

                      <div
                        className={`size-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ring-1 transition-transform group-hover:scale-105 ${getAvatarPalette(
                          c.phone
                        )}`}
                      >
                        {getPhoneBadgeText(c.phone)}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[13px] font-semibold text-slate-900 truncate">
                            {c.phone}
                          </p>
                          <span suppressHydrationWarning className="text-[11px] text-slate-400 tabular-nums shrink-0">
                            {formatListTime(c.latest.createdAt)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 mt-0.5">
                          {isOut && (
                            <CheckCheck
                              className={`size-3.5 shrink-0 ${
                                c.latest.status === "failed"
                                  ? "text-rose-500"
                                  : "text-sky-500"
                              }`}
                            />
                          )}
                          <p className="text-xs text-slate-500 truncate">
                            {c.latest.body.replace(/\s+/g, " ").trim()}
                          </p>
                        </div>

                        {c.latestOrder && (
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200/80 text-[10px] font-semibold">
                              <Package className="size-2.5" />#{c.latestOrder}
                            </span>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Right Pane: WhatsApp Chat Canvas */}
          <main
            className={`${
              isCanvasOpenOnMobile ? "flex" : "hidden lg:flex"
            } flex-1 flex-col min-w-0 min-h-0 wa-wallpaper`}
          >
            <div className="h-14 px-3 sm:px-4 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={handleBackToList}
                  aria-label="Back to chats"
                  className="lg:hidden p-1.5 -ml-1 rounded-full text-slate-600 hover:bg-slate-100 active:scale-95 transition"
                >
                  <ArrowLeft className="size-5" />
                </button>

                <div
                  className={`size-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ring-1 ${
                    selectedPhone
                      ? getAvatarPalette(selectedPhone)
                      : "bg-gradient-to-br from-emerald-500 to-teal-600 text-white ring-emerald-500/20"
                  }`}
                >
                  {selectedPhone ? (
                    getPhoneBadgeText(selectedPhone)
                  ) : (
                    <MessageSquarePlus className="size-4" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {selectedPhone || "New WhatsApp Message"}
                    </p>
                    {selectedPhone && (
                      <button
                        type="button"
                        onClick={() => handleCopy(selectedPhone)}
                        title="Copy customer phone"
                        className="p-1 rounded-full text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition"
                      >
                        {copiedText === selectedPhone ? (
                          <Check className="size-3 text-emerald-600" />
                        ) : (
                          <Copy className="size-3" />
                        )}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">
                    {selectedPhone
                      ? activeConvo?.latestOrder
                        ? `Linked Order #${activeConvo.latestOrder}`
                        : "Official Business API Thread"
                      : "Enter recipient phone number below"}
                  </p>
                </div>
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={handleRefresh}
                disabled={isPending}
                title="Refresh thread"
                className="size-8 p-0 rounded-full text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 shrink-0"
              >
                <RefreshCw
                  className={`size-3.5 ${isPending ? "animate-spin text-emerald-600" : ""}`}
                />
              </Button>
            </div>

            {!selectedPhone && (
              <div className="px-3.5 sm:px-5 py-2.5 bg-emerald-50/90 border-b border-emerald-200/70 flex items-center gap-2.5 shrink-0">
                <Phone className="size-4 text-emerald-600 shrink-0" />
                <input
                  ref={newPhoneInputRef}
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="Recipient phone (e.g. 9876543210 or 919876543210)"
                  className="flex-1 bg-white px-3 py-1.5 rounded-lg border border-emerald-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-2">
              {activeConvo ? (
                <>
                  {activeConvo.msgs.map((m, idx) => {
                    const isOut = m.direction === "outbound";
                    const prev = idx > 0 ? activeConvo.msgs[idx - 1] : null;
                    const showDate =
                      !prev ||
                      new Date(prev.createdAt).toDateString() !==
                        new Date(m.createdAt).toDateString();

                    return (
                      <div key={m.id} className="space-y-2">
                        {showDate && (
                          <div className="flex justify-center py-1.5">
                            <span className="px-3 py-1 rounded-full bg-white/90 text-[10px] font-semibold text-slate-500 shadow-2xs ring-1 ring-slate-200/60">
                              {formatDateDivider(m.createdAt)}
                            </span>
                          </div>
                        )}

                        <div
                          className={`wa-pop-in flex ${
                            isOut ? "justify-end" : "justify-start"
                          }`}
                        >
                          <div
                            className={`relative max-w-[85%] sm:max-w-[72%] rounded-2xl px-3.5 py-2 shadow-xs text-sm ${
                              isOut
                                ? "bg-[#D9FDD3] text-slate-900 rounded-tr-sm"
                                : "bg-white text-slate-900 rounded-tl-sm"
                            }`}
                          >
                            {(m.subject || m.orderNumber) && (
                              <div className="flex items-center flex-wrap gap-1.5 mb-1">
                                {m.subject && (
                                  <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                                    {m.subject}
                                  </span>
                                )}
                                {m.orderNumber && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100/80 text-amber-900 text-[10px] font-semibold">
                                    #{m.orderNumber}
                                  </span>
                                )}
                              </div>
                            )}

                            <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
                              {m.body}
                            </p>

                            <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-slate-500">
                              <span suppressHydrationWarning>
                                {new Date(m.createdAt).toLocaleTimeString("en-US", {
                                  hour: "numeric",
                                  minute: "2-digit",
                                  hour12: true,
                                  timeZone: "Asia/Kolkata",
                                })}
                              </span>
                              {isOut &&
                                (m.status === "failed" ? (
                                  <AlertCircle
                                    className="size-3 text-rose-500"
                                    aria-label="Failed"
                                  />
                                ) : (
                                  <CheckCheck className="size-3.5 text-sky-600" />
                                ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                  <div className="wa-fade-in max-w-xs rounded-2xl bg-white/90 backdrop-blur-xs p-5 shadow-xs ring-1 ring-slate-200/70 space-y-2">
                    <div className="size-11 mx-auto rounded-2xl bg-[#25D366]/12 text-[#25D366] flex items-center justify-center">
                      <WhatsAppGlyph className="size-6" />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      {isNewChat
                        ? "Start a WhatsApp conversation"
                        : "Select a conversation"}
                    </p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Use an approved <strong>Template</strong> to initiate a
                      new chat, or switch to <strong>24h Reply</strong> for
                      active customer threads.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={handleSendChat}
              className="p-2.5 sm:p-3 bg-[#F0F2F5] border-t border-slate-200/80 space-y-2 shrink-0"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center p-0.5 rounded-full bg-white border border-slate-200/80 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setReplyMode("template")}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold transition ${
                      replyMode === "template"
                        ? "bg-emerald-600 text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Template
                  </button>
                  <button
                    type="button"
                    disabled={!window24h.isOpen}
                    onClick={() => window24h.isOpen && setReplyMode("text")}
                    title={
                      window24h.isOpen
                        ? `24h reply window open (${window24h.remainingLabel})`
                        : "24h window closed — send an approved Template until customer replies"
                    }
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold transition disabled:opacity-45 disabled:cursor-not-allowed ${
                      replyMode === "text" && window24h.isOpen
                        ? "bg-emerald-600 text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    24h Reply{window24h.isOpen && window24h.remainingLabel ? ` (${window24h.remainingLabel})` : " (Closed)"}
                  </button>
                </div>

                {!window24h.isOpen && !isNewChat && activeConvo && (
                  <span className="text-[10px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/70">
                    24h window expired • Template required
                  </span>
                )}

                {replyMode === "text" && (
                  <div className="flex items-center gap-1 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                    {QUICK_REPLIES.map((qr) => (
                      <button
                        key={qr.label}
                        type="button"
                        onClick={() => setTextReply(qr.text)}
                        className="px-2 py-0.5 rounded-full bg-white border border-slate-200/80 text-[10px] font-medium text-slate-600 hover:border-emerald-300 hover:text-emerald-700 whitespace-nowrap transition"
                      >
                        {qr.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {replyMode === "template" ? (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    className="sm:col-span-4 h-9 px-2.5 rounded-xl bg-white border border-slate-200/90 text-xs text-slate-900 outline-none focus:border-emerald-500"
                  >
                    {templates.length === 0 ? (
                      <option value={tplName}>{tplName}</option>
                    ) : (
                      templates.map((t) => (
                        <option key={t.id} value={t.name}>
                          {t.name} ({t.status})
                        </option>
                      ))
                    )}
                  </select>
                  <input
                    type="text"
                    required
                    value={tplParams}
                    onChange={(e) => setTplParams(e.target.value)}
                    placeholder="Variables: Val1 | Val2"
                    className="sm:col-span-4 h-9 px-3 rounded-xl bg-white border border-slate-200/90 text-xs text-slate-900 outline-none focus:border-emerald-500"
                  />
                  <div className="sm:col-span-4 flex items-center gap-2">
                    <input
                      type="text"
                      value={tplOrderNum}
                      onChange={(e) => setTplOrderNum(e.target.value)}
                      placeholder="Order # (optional)"
                      className="flex-1 min-w-0 h-9 px-2.5 rounded-xl bg-white border border-slate-200/90 text-xs text-slate-900 outline-none focus:border-emerald-500"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={isPending || (!selectedPhone && !newPhone.trim())}
                      className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white gap-1.5 text-xs font-semibold shrink-0 shadow-xs"
                    >
                      {isPending ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Send className="size-3.5" />
                      )}
                      <span>Send</span>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    value={textReply}
                    onChange={(e) => setTextReply(e.target.value)}
                    placeholder="Type a WhatsApp message..."
                    className="flex-1 h-10 px-4 rounded-full bg-white border border-slate-200/90 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 transition"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={
                      isPending ||
                      !textReply.trim() ||
                      (!selectedPhone && !newPhone.trim())
                    }
                    className="size-10 p-0 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-sm shadow-emerald-500/25 shrink-0 transition active:scale-95"
                  >
                    {isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Send className="size-4" />
                    )}
                  </Button>
                </div>
              )}
            </form>
          </main>
        </div>
      ) : (
        /* ========================= TEMPLATES STUDIO ========================= */
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-slate-50/40">
          {/* Templates Sub-Toolbar */}
          <div className="px-3.5 sm:px-5 py-2.5 border-b border-slate-200/80 bg-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {templateView === "builder" ? (
                <button
                  type="button"
                  onClick={() => setTemplateView("library")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-emerald-700 transition"
                >
                  <ArrowLeft className="size-4" />
                  <span>Back to Library</span>
                </button>
              ) : (
                <span className="text-xs font-bold text-slate-800 truncate">
                  Meta Template Library
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {templateView === "library" ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSyncTemplates}
                    disabled={isPending}
                    className="h-8 px-2.5 sm:px-3 gap-1.5 rounded-full text-xs border-slate-200 hover:border-emerald-300 hover:text-emerald-700"
                  >
                    <RefreshCw
                      className={`size-3.5 ${isPending ? "animate-spin" : ""}`}
                    />
                    <span className="hidden sm:inline">Sync Status</span>
                    <span className="sm:hidden">Sync</span>
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setTemplateView("builder");
                      setBuilderMobileTab("edit");
                    }}
                    className="h-8 px-3 sm:px-3.5 gap-1.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold shadow-xs"
                  >
                    <FilePlus2 className="size-3.5" />
                    <span>Create Template</span>
                  </Button>
                </>
              ) : (
                /* Mobile Edit / Preview Switcher for Builder */
                <div className="lg:hidden inline-flex items-center p-0.5 rounded-full bg-slate-100 border border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setBuilderMobileTab("edit")}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                      builderMobileTab === "edit"
                        ? "bg-white text-emerald-700 shadow-2xs"
                        : "text-slate-600"
                    }`}
                  >
                    <PencilLine className="size-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuilderMobileTab("preview")}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                      builderMobileTab === "preview"
                        ? "bg-white text-emerald-700 shadow-2xs"
                        : "text-slate-600"
                    }`}
                  >
                    <Eye className="size-3" />
                    Preview
                  </button>
                </div>
              )}
            </div>
          </div>

          {templateView === "library" ? (
            /* 2-PANE LIBRARY + LIVE PREVIEW */
            <div className="flex-1 flex min-h-0 overflow-hidden">
              {/* Left: Template List */}
              <section className="flex-1 lg:max-w-[440px] xl:max-w-[480px] flex flex-col lg:border-r border-slate-200/80 bg-white min-h-0">
                <div className="p-3 border-b border-slate-100 space-y-2.5 bg-slate-50/40 shrink-0">
                  <div className="flex items-center gap-2 bg-white focus-within:ring-2 focus-within:ring-emerald-500/20 border border-slate-200/90 focus-within:border-emerald-400 rounded-xl px-3 h-9 transition-all">
                    <Search className="size-3.5 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={templateSearch}
                      onChange={(e) => setTemplateSearch(e.target.value)}
                      placeholder="Search template name or ID..."
                      className="w-full bg-transparent text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none"
                    />
                    {templateSearch && (
                      <button
                        type="button"
                        onClick={() => setTemplateSearch("")}
                        className="p-0.5 text-slate-400 hover:text-slate-700"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                    {(["ALL", "APPROVED", "PENDING", "REJECTED"] as const).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setTemplateFilter(st)}
                          className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition ${
                            templateFilter === st
                              ? "bg-slate-900 text-white shadow-2xs"
                              : "bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {st === "ALL"
                            ? `All (${templates.length})`
                            : st.charAt(0) + st.slice(1).toLowerCase()}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 pb-20 lg:pb-4">
                  {filteredTemplates.length === 0 ? (
                    <div className="p-10 text-center space-y-2">
                      <div className="size-11 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                        <FileText className="size-5" />
                      </div>
                      <p className="text-sm font-semibold text-slate-700">
                        No templates found
                      </p>
                      <p className="text-xs text-slate-400">
                        Try another filter or create a new template.
                      </p>
                    </div>
                  ) : (
                    filteredTemplates.map((t) => {
                      const active = selectedTemplate?.id === t.id;
                      const preview = extractTemplatePreview(t);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleSelectTemplate(t)}
                          className={`group relative w-full text-left px-4 py-3.5 transition-colors ${
                            active
                              ? "bg-emerald-50/75"
                              : "bg-white hover:bg-slate-50/90"
                          }`}
                        >
                          <span
                            className={`absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-gradient-to-b from-emerald-500 to-teal-600 transition-all ${
                              active
                                ? "opacity-100 scale-y-100"
                                : "opacity-0 scale-y-50 group-hover:opacity-30"
                            }`}
                          />

                          <div className="flex items-start justify-between gap-2">
                            <p
                              className={`text-xs sm:text-[13px] truncate ${
                                active
                                  ? "font-bold text-emerald-950"
                                  : "font-semibold text-slate-900"
                              }`}
                            >
                              {t.name}
                            </p>
                            <TemplateStatusBadge status={t.status} />
                          </div>

                          <p className="text-[11px] text-slate-500 mt-1">
                            {t.category} • {t.language.toUpperCase()} • ID:{" "}
                            {t.id}
                          </p>

                          {preview.body && (
                            <p className="text-xs text-slate-500 truncate mt-1.5">
                              {preview.body}
                            </p>
                          )}

                          <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-emerald-700">
                            <span className="inline-flex items-center gap-1">
                              <Eye className="size-3" />
                              Tap to preview
                            </span>
                            {t.status.toUpperCase() === "APPROVED" && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100/80 text-emerald-800">
                                Ready to send
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </section>

              {/* Right: Desktop Live Template Inspector & Phone Mockup */}
              <aside className="hidden lg:flex flex-1 flex-col overflow-y-auto p-6 bg-slate-50/60">
                {selectedTemplate && selectedTemplatePreview ? (
                  <div
                    key={selectedTemplate.id}
                    className="wa-fade-in max-w-md w-full mx-auto space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-slate-900 break-all">
                            {selectedTemplate.name}
                          </h3>
                          <TemplateStatusBadge
                            status={selectedTemplate.status}
                          />
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {selectedTemplate.category} •{" "}
                          {selectedTemplate.language.toUpperCase()} • ID:{" "}
                          {selectedTemplate.id}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(selectedTemplate.name)}
                        title="Copy template name"
                        className="p-2 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-emerald-700 hover:border-emerald-300 transition shrink-0"
                      >
                        {copiedText === selectedTemplate.name ? (
                          <Check className="size-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                      </button>
                    </div>

                    <WhatsAppPhoneMockup
                      storeName={initialData.storeName}
                      header={selectedTemplatePreview.header}
                      body={selectedTemplatePreview.body}
                      footer={selectedTemplatePreview.footer}
                      buttonText={selectedTemplatePreview.buttonText}
                      emptyFallback={
                        <div className="space-y-2 py-1">
                          <p className="text-xs font-semibold text-slate-800">
                            {selectedTemplate.name.replace(/_/g, " ")}
                          </p>
                          <p className="text-[11px] text-slate-500 leading-relaxed">
                            Meta template content is managed on Fast2SMS. Pass{" "}
                            <code className="px-1 py-0.5 rounded bg-slate-100 text-[10px]">
                              components
                            </code>{" "}
                            from your sync action to display the exact approved
                            body text here.
                          </p>
                        </div>
                      }
                    />

                    {/* Quick Actions */}
                    <div className="flex items-center gap-2">
                      {selectedTemplate.status.toUpperCase() === "APPROVED" ? (
                        <Button
                          onClick={() =>
                            handleUseTemplateInChat(selectedTemplate.name)
                          }
                          className="flex-1 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white gap-1.5 text-xs font-semibold shadow-sm"
                        >
                          <Send className="size-3.5" />
                          Use in Chat
                        </Button>
                      ) : (
                        <div className="flex-1 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200/80 text-[11px] text-amber-800 font-medium flex items-center gap-1.5">
                          <Info className="size-3.5 shrink-0" />
                          <span>
                            Waiting for Meta approval before sending.
                          </span>
                        </div>
                      )}
                      <Button
                        variant="outline"
                        onClick={() =>
                          handleDuplicateToBuilder(selectedTemplate)
                        }
                        className="rounded-full border-slate-200 text-slate-700 hover:border-emerald-300 hover:text-emerald-700 gap-1.5 text-xs"
                      >
                        <CopyPlus className="size-3.5" />
                        Duplicate
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    Select a template on the left to inspect its preview.
                  </div>
                )}
              </aside>
            </div>
          ) : (
            /* GUIDED TEMPLATE BUILDER */
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 pb-24 lg:pb-8">
              <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left: Guided Form */}
                <form
                  onSubmit={handleCreateTemplate}
                  className={`${
                    builderMobileTab === "preview" ? "hidden lg:block" : "block"
                  } lg:col-span-7 space-y-4`}
                >
                  {/* 1-Click Starter Presets */}
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-2.5 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Sparkles className="size-3.5 text-emerald-600" />
                      <span>Quick Start Presets</span>
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                      {BUILDER_PRESETS.map((p) => (
                        <button
                          key={p.name}
                          type="button"
                          onClick={() => applyPreset(p)}
                          className="px-3 py-1.5 rounded-full bg-emerald-50/75 hover:bg-emerald-600 text-emerald-800 hover:text-white text-[11px] font-semibold whitespace-nowrap transition"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Step 1: Basics */}
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-3.5 shadow-2xs">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      1. Template Details
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-700">
                          Template Name
                        </label>
                        <input
                          type="text"
                          required
                          value={cName}
                          onChange={(e) => setCName(e.target.value)}
                          placeholder="e.g. order_shipped_v1"
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                        />
                        {normalizedSlugPreview && (
                          <p className="text-[10px] text-slate-400">
                            Meta ID:{" "}
                            <span className="font-mono text-emerald-700">
                              {normalizedSlugPreview}
                            </span>
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-700">
                          Category
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { id: "UTILITY", label: "Utility", sub: "Orders" },
                              {
                                id: "MARKETING",
                                label: "Marketing",
                                sub: "Offers",
                              },
                            ] as const
                          ).map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setCCategory(cat.id)}
                              className={`px-2.5 py-1.5 rounded-xl border text-left transition ${
                                cCategory === cat.id
                                  ? "border-emerald-500 bg-emerald-50/70 text-emerald-900"
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                            >
                              <p className="text-xs font-bold leading-tight">
                                {cat.label}
                              </p>
                              <p className="text-[10px] opacity-70">
                                {cat.sub}
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: Message Content + Auto Variable Samples */}
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-3.5 shadow-2xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        2. Message Content
                      </p>
                      <button
                        type="button"
                        onClick={insertNextVariable}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold transition"
                      >
                        <Plus className="size-3" />
                        Add Variable
                      </button>
                    </div>

                    <textarea
                      ref={bodyTextareaRef}
                      required
                      rows={4}
                      value={cBody}
                      onChange={(e) => setCBody(e.target.value)}
                      placeholder="Hi {{1}}, your order {{2}} update is ready."
                      className="w-full p-3 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 resize-y"
                    />

                    {/* Auto-Generated Sample Inputs for Each {{n}} */}
                    {detectedVariables.length > 0 && (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-2.5">
                        <p className="text-[11px] font-semibold text-slate-600">
                          Sample values for Meta review (auto-detected)
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {detectedVariables.map((varNum) => (
                            <div
                              key={varNum}
                              className="flex items-center gap-2 bg-white rounded-lg border border-slate-200 px-2.5 h-9"
                            >
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold shrink-0">
                                {`{{${varNum}}}`}
                              </span>
                              <input
                                type="text"
                                required
                                value={sampleMap[varNum] || ""}
                                onChange={(e) =>
                                  setSampleMap((prev) => ({
                                    ...prev,
                                    [varNum]: e.target.value,
                                  }))
                                }
                                placeholder={`Example for {{${varNum}}}`}
                                className="flex-1 min-w-0 text-xs text-slate-900 outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Step 3: Optional Add-ons (Header, Footer, Button) */}
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-3.5 shadow-2xs">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      3. Optional Add-ons
                    </p>

                    {/* Header Toggle */}
                    <div className="space-y-2">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-xs font-semibold text-slate-700">
                          Bold Header
                        </span>
                        <input
                          type="checkbox"
                          checked={enableHeader}
                          onChange={(e) => setEnableHeader(e.target.checked)}
                          className="accent-emerald-600 size-4"
                        />
                      </label>
                      {enableHeader && (
                        <input
                          type="text"
                          value={cHeader}
                          onChange={(e) => setCHeader(e.target.value)}
                          placeholder="e.g. Order Update"
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 outline-none focus:border-emerald-500"
                        />
                      )}
                    </div>

                    {/* Footer Toggle */}
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-xs font-semibold text-slate-700">
                          Footer Note
                        </span>
                        <input
                          type="checkbox"
                          checked={enableFooter}
                          onChange={(e) => setEnableFooter(e.target.checked)}
                          className="accent-emerald-600 size-4"
                        />
                      </label>
                      {enableFooter && (
                        <input
                          type="text"
                          value={cFooter}
                          onChange={(e) => setCFooter(e.target.value)}
                          placeholder="e.g. Brand tagline"
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 outline-none focus:border-emerald-500"
                        />
                      )}
                    </div>

                    {/* CTA Button Toggle */}
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <Link2 className="size-3.5 text-slate-400" />
                          Website Link Button
                        </span>
                        <input
                          type="checkbox"
                          checked={enableButton}
                          onChange={(e) => setEnableButton(e.target.checked)}
                          className="accent-emerald-600 size-4"
                        />
                      </label>
                      {enableButton && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={cBtnText}
                            onChange={(e) => setCBtnText(e.target.value)}
                            placeholder="Button label (e.g. Track Order)"
                            className="h-9 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 outline-none focus:border-emerald-500"
                          />
                          <input
                            type="text"
                            value={cBtnUrl}
                            onChange={(e) => setCBtnUrl(e.target.value)}
                            placeholder="https://.../order/{{1}}"
                            className="h-9 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 outline-none focus:border-emerald-500"
                          />
                          <input
                            type="text"
                            value={cBtnEx}
                            onChange={(e) => setCBtnEx(e.target.value)}
                            placeholder="Sample full URL for Meta review"
                            className="sm:col-span-2 h-9 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 outline-none focus:border-emerald-500"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Submit Action */}
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setTemplateView("library")}
                      className="rounded-full text-xs text-slate-500"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={isPending || !normalizedSlugPreview}
                      className="gap-2 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white px-5 h-10 text-xs font-semibold shadow-sm shadow-emerald-500/20"
                    >
                      {isPending ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Sparkles className="size-4" />
                      )}
                      Submit Template to Meta
                    </Button>
                  </div>
                </form>

                {/* Right: Sticky Live Preview */}
                <div
                  className={`${
                    builderMobileTab === "edit" ? "hidden lg:block" : "block"
                  } lg:col-span-5 lg:sticky lg:top-2 space-y-3`}
                >
                  <WhatsAppPhoneMockup
                    storeName={initialData.storeName}
                    header={enableHeader ? cHeader : ""}
                    body={builderPreviewBody}
                    footer={enableFooter ? cFooter : ""}
                    buttonText={enableButton ? cBtnText : ""}
                  />
                  <p className="text-[11px] text-slate-400 text-center px-2">
                    Live preview updates automatically as you edit fields or
                    sample values.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mobile Bottom Sheet for Template Live Preview */}
      {mobilePreviewOpen && selectedTemplate && selectedTemplatePreview && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end justify-center">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={() => setMobilePreviewOpen(false)}
          />
          <div className="wa-pop-in relative z-10 w-full max-h-[88dvh] bg-white rounded-t-3xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {selectedTemplate.name}
                  </p>
                  <TemplateStatusBadge status={selectedTemplate.status} />
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {selectedTemplate.category} •{" "}
                  {selectedTemplate.language.toUpperCase()} • ID:{" "}
                  {selectedTemplate.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobilePreviewOpen(false)}
                className="p-2 rounded-full text-slate-500 hover:bg-slate-100 shrink-0"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <WhatsAppPhoneMockup
                storeName={initialData.storeName}
                header={selectedTemplatePreview.header}
                body={selectedTemplatePreview.body}
                footer={selectedTemplatePreview.footer}
                buttonText={selectedTemplatePreview.buttonText}
                emptyFallback={
                  <div className="space-y-2 py-1">
                    <p className="text-xs font-semibold text-slate-800">
                      {selectedTemplate.name.replace(/_/g, " ")}
                    </p>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Return{" "}
                      <code className="px-1 py-0.5 rounded bg-slate-100 text-[10px]">
                        components
                      </code>{" "}
                      from your template sync action to render the full approved
                      message text here.
                    </p>
                  </div>
                }
              />

              <div className="flex items-center gap-2 pb-2">
                {selectedTemplate.status.toUpperCase() === "APPROVED" && (
                  <Button
                    onClick={() =>
                      handleUseTemplateInChat(selectedTemplate.name)
                    }
                    className="flex-1 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white gap-1.5 text-xs font-semibold"
                  >
                    <Send className="size-3.5" />
                    Use in Chat
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => handleDuplicateToBuilder(selectedTemplate)}
                  className="flex-1 rounded-full border-slate-200 text-slate-700 gap-1.5 text-xs"
                >
                  <CopyPlus className="size-3.5" />
                  Duplicate in Builder
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}