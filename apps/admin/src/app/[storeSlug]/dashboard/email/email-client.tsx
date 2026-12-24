"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  FileText,
  Forward,
  Inbox,
  Loader2,
  Mail,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Package,
  Paperclip,
  PenSquare,
  RefreshCw,
  Reply,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  deleteStoreMessageAction,
  sendSupportEmailAction,
} from "../messages/actions";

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
  messages: StoreMessageRow[];
}

interface AttachmentItem {
  filename: string;
  content: string;
}

async function filesToBase64(files: FileList): Promise<AttachmentItem[]> {
  const items: AttachmentItem[] = [];
  for (const file of Array.from(files)) {
    const base64 = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || "");
        resolve(res.includes(",") ? res.split(",")[1] || "" : res);
      };
      reader.readAsDataURL(file);
    });
    if (base64) items.push({ filename: file.name, content: base64 });
  }
  return items;
}

type FolderId = "inbox" | "sent" | "all" | "orders" | "failed";

const AVATAR_PALETTES = [
  "bg-indigo-100 text-indigo-700 ring-indigo-200/70",
  "bg-violet-100 text-violet-700 ring-violet-200/70",
  "bg-sky-100 text-sky-700 ring-sky-200/70",
  "bg-emerald-100 text-emerald-700 ring-emerald-200/70",
  "bg-amber-100 text-amber-800 ring-amber-200/70",
  "bg-rose-100 text-rose-700 ring-rose-200/70",
  "bg-teal-100 text-teal-700 ring-teal-200/70",
  "bg-fuchsia-100 text-fuchsia-700 ring-fuchsia-200/70",
];

const QUICK_REPLIES = [
  {
    label: "Acknowledge",
    text: "Hi,\n\nThank you for reaching out! We have received your message and our team is looking into this for you.",
  },
  {
    label: "Order Processing",
    text: "Hi,\n\nYour order is currently being prepared and we will share the tracking details as soon as it ships.",
  },
  {
    label: "Ask for Order #",
    text: "Hi,\n\nCould you please share your Order Number so we can check the exact status for you right away?",
  },
];

function getAvatarPalette(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
}

function parseAddress(raw: string) {
  const match = raw.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    const name = match[1].replace(/^"|"$/g, "").trim();
    const email = match[2].trim();
    return { name: name || email.split("@")[0], email };
  }
  const clean = raw.trim();
  return { name: clean.split("@")[0] || clean, email: clean };
}

function getInitials(raw: string) {
  const { name } = parseAddress(raw);
  const parts = name.replace(/[^a-zA-Z0-9\s]/g, " ").trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) || "M").toUpperCase();
}

function formatListTime(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "2-digit" }),
  });
}

function formatFullDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function splitQuotedBody(body: string) {
  const markerRegex = /\n\s*---\s*On\s.+?\swrote\s*---\s*\n/i;
  const match = body.match(markerRegex);
  if (!match || match.index === undefined) {
    return { main: body, quoted: null };
  }
  return {
    main: body.slice(0, match.index).trimEnd(),
    quoted: body.slice(match.index).trimStart(),
  };
}

/**
 * Sanitizes active tags and wraps HTML emails with clean responsive styling
 * so branded templates render full-width on both mobile and desktop.
 */
function buildResponsiveEmailDoc(rawHtml: string) {
  const safeHtml = rawHtml
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\son\w+='[^']*'/gi, "");

  const responsiveReset = `
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <base target="_blank" />
    <style>
      html {
        margin: 0;
        padding: 0;
        width: 100%;
        background: #ffffff;
      }
      body {
        margin: 0 !important;
        padding: 12px !important;
        width: 100% !important;
        max-width: 100% !important;
        box-sizing: border-box !important;
        background: #ffffff;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        -webkit-text-size-adjust: 100%;
        overflow-x: hidden;
      }
      img, svg, video {
        max-width: 100% !important;
        height: auto !important;
      }
      table {
        max-width: 100% !important;
      }
      div, td, th, p, a {
        max-width: 100% !important;
        box-sizing: border-box;
      }
    </style>
  `;

  if (/<head[^>]*>/i.test(safeHtml)) {
    return safeHtml.replace(
      /<head[^>]*>/i,
      (match) => `${match}${responsiveReset}`
    );
  }
  return `<!DOCTYPE html><html><head>${responsiveReset}</head><body>${safeHtml}</body></html>`;
}

function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  const config =
    s === "bounced" || s === "failed"
      ? {
          wrap: "bg-rose-50 text-rose-700 ring-rose-200/80",
          dot: "bg-rose-500",
        }
      : s === "opened" || s === "delivered"
        ? {
            wrap: "bg-emerald-50 text-emerald-700 ring-emerald-200/80",
            dot: "bg-emerald-500",
          }
        : s === "received"
          ? {
              wrap: "bg-indigo-50 text-indigo-700 ring-indigo-200/80",
              dot: "bg-indigo-500",
            }
          : {
              wrap: "bg-slate-100 text-slate-600 ring-slate-200/80",
              dot: "bg-slate-400",
            };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ring-1 ring-inset shrink-0 ${config.wrap}`}
    >
      <span className={`size-1.5 rounded-full ${config.dot}`} />
      {status}
    </span>
  );
}

export function EmailClient({
  storeSlug,
  initialData,
}: {
  storeSlug: string;
  initialData: PortalData;
}) {
  const router = useRouter();
  const activeSupportEmail =
    initialData.supportEmail ||
    initialData.customFromEmail ||
    "support@presentique.in";

  // Navigation & Selection State
  const [folder, setFolder] = useState<FolderId>("inbox");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Reader State
  const [showInlineReply, setShowInlineReply] = useState(false);
  const [inlineReply, setInlineReply] = useState("");
  const [showQuoted, setShowQuoted] = useState(false);
  const [viewMode, setViewMode] = useState<"html" | "text">("html");
  const [iframeHeight, setIframeHeight] = useState<number>(360);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Compose Window State
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeMinimized, setComposeMinimized] = useState(false);
  const [composeMaximized, setComposeMaximized] = useState(false);
  const [fromEmail, setFromEmail] = useState(
    initialData.supportEmail || "support@presentique.in"
  );
  const [toEmail, setToEmail] = useState("");
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [ccEmail, setCcEmail] = useState("");
  const [bccEmail, setBccEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [includeSignature, setIncludeSignature] = useState(true);
  const [composeFiles, setComposeFiles] = useState<AttachmentItem[]>([]);
  const [replyFiles, setReplyFiles] = useState<AttachmentItem[]>([]);

  // Feedback & Transition
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const replyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const composeFileRef = useRef<HTMLInputElement | null>(null);
  const replyFileRef = useRef<HTMLInputElement | null>(null);

  // Emails sorted newest first
  const allEmails = useMemo(() => {
    return initialData.messages
      .filter((m) => m.channel === "email")
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [initialData.messages]);

  const counts = useMemo(() => {
    let inbox = 0;
    let sent = 0;
    let orders = 0;
    let failed = 0;
    for (const m of allEmails) {
      if (m.direction === "inbound") inbox++;
      if (m.direction === "outbound") sent++;
      if (m.orderNumber) orders++;
      if (m.status === "failed" || m.status === "bounced") failed++;
    }
    return { all: allEmails.length, inbox, sent, orders, failed };
  }, [allEmails]);

  const filteredEmails = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEmails.filter((m) => {
      if (folder === "inbox" && m.direction !== "inbound") return false;
      if (folder === "sent" && m.direction !== "outbound") return false;
      if (folder === "orders" && !m.orderNumber) return false;
      if (
        folder === "failed" &&
        m.status !== "failed" &&
        m.status !== "bounced"
      )
        return false;

      if (!q) return true;
      return (
        (m.subject || "").toLowerCase().includes(q) ||
        m.fromAddress.toLowerCase().includes(q) ||
        m.toAddress.toLowerCase().includes(q) ||
        m.body.toLowerCase().includes(q) ||
        (m.orderNumber || "").toLowerCase().includes(q)
      );
    });
  }, [allEmails, folder, search]);

  const selectedEmail = useMemo(
    () => allEmails.find((m) => m.id === selectedId) || null,
    [allEmails, selectedId]
  );

  const selectedIndex = useMemo(
    () => filteredEmails.findIndex((m) => m.id === selectedId),
    [filteredEmails, selectedId]
  );

  const responsiveHtmlDoc = useMemo(() => {
    if (!selectedEmail?.htmlBody) return null;
    return buildResponsiveEmailDoc(selectedEmail.htmlBody);
  }, [selectedEmail]);

  const syncIframeHeight = () => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    try {
      const doc = iframe.contentDocument;
      if (!doc) return;
      const nextHeight = Math.max(
        doc.body?.scrollHeight || 0,
        doc.documentElement?.scrollHeight || 0,
        240
      );
      setIframeHeight(Math.min(nextHeight + 16, 1600));
    } catch {
      setIframeHeight(420);
    }
  };

  // Auto-dismiss success notices after 5s
  useEffect(() => {
    if (!notice || notice.type === "error") return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  // Focus reply textarea when opened
  useEffect(() => {
    if (showInlineReply) {
      setTimeout(() => replyTextareaRef.current?.focus(), 60);
    }
  }, [showInlineReply]);

  // Keyboard shortcuts (c = compose, r = reply, j/k = next/prev, Esc = close)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (e.key === "Escape") {
        if (composeOpen && !composeMinimized) setComposeMinimized(true);
        else if (showInlineReply) setShowInlineReply(false);
        return;
      }

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "c") {
        e.preventDefault();
        openFreshCompose();
      } else if (e.key === "r" && selectedEmail) {
        e.preventDefault();
        setShowInlineReply(true);
      } else if (e.key === "j" && filteredEmails.length > 0) {
        e.preventDefault();
        const nextIdx =
          selectedIndex === -1
            ? 0
            : Math.min(selectedIndex + 1, filteredEmails.length - 1);
        selectEmail(filteredEmails[nextIdx].id);
      } else if (e.key === "k" && filteredEmails.length > 0) {
        e.preventDefault();
        const prevIdx =
          selectedIndex <= 0 ? 0 : Math.max(selectedIndex - 1, 0);
        selectEmail(filteredEmails[prevIdx].id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    composeOpen,
    composeMinimized,
    filteredEmails,
    selectedEmail,
    selectedIndex,
    showInlineReply,
  ]);

  const selectEmail = (id: string) => {
    setSelectedId(id);
    setShowInlineReply(false);
    setInlineReply("");
    setShowQuoted(false);
    setViewMode("html");
    setIframeHeight(360);
  };

  const openFreshCompose = () => {
    setToEmail("");
    setSubject("");
    setBody("");
    setOrderNumber("");
    setComposeMinimized(false);
    setComposeOpen(true);
  };

  const handleForward = (msg: StoreMessageRow) => {
    const fwdSubject = msg.subject?.startsWith("Fwd:")
      ? msg.subject
      : `Fwd: ${msg.subject || "(No subject)"}`;
    const fwdBody = `\n\n---------- Forwarded message ---------\nFrom: ${msg.fromAddress}\nDate: ${formatFullDate(msg.createdAt)}\nSubject: ${msg.subject || "(No subject)"}\nTo: ${msg.toAddress}\n\n${msg.body}`;
    setToEmail("");
    setSubject(fwdSubject);
    setBody(fwdBody);
    setOrderNumber(msg.orderNumber || "");
    setComposeMinimized(false);
    setComposeOpen(true);
  };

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

  const handleDelete = (id: string) => {
    setNotice(null);
    startTransition(async () => {
      await deleteStoreMessageAction(storeSlug, id);
      if (selectedId === id) setSelectedId(null);
      setNotice({ type: "success", text: "Email deleted." });
      router.refresh();
    });
  };

  const handleSendCompose = (e: React.FormEvent) => {
    e.preventDefault();
    if (!toEmail.trim() || !subject.trim() || !body.trim()) return;
    setNotice(null);
    startTransition(async () => {
      const res = await sendSupportEmailAction(storeSlug, {
        to: toEmail.trim(),
        cc: ccEmail.trim() || undefined,
        bcc: bccEmail.trim() || undefined,
        fromEmail,
        subject: subject.trim(),
        body: body.trim(),
        includeSignature,
        attachments: composeFiles,
        orderNumber: orderNumber.trim() || undefined,
      });
      if (res.success) {
        setNotice({
          type: "success",
          text: `Email sent from ${fromEmail} to ${toEmail.trim()}`,
        });
        setComposeOpen(false);
        setComposeMinimized(false);
        setToEmail("");
        setCcEmail("");
        setBccEmail("");
        setSubject("");
        setBody("");
        setOrderNumber("");
        setComposeFiles([]);
        router.refresh();
      } else {
        setNotice({
          type: "error",
          text: res.error || "Failed to send email.",
        });
      }
    });
  };

  const handleSendInlineReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmail || !inlineReply.trim()) return;
    const targetRaw =
      selectedEmail.direction === "inbound"
        ? selectedEmail.fromAddress
        : selectedEmail.toAddress;
    const target = parseAddress(targetRaw).email;
    const replySubject = selectedEmail.subject?.startsWith("Re:")
      ? selectedEmail.subject
      : `Re: ${selectedEmail.subject || "Your Order"}`;

    setNotice(null);
    startTransition(async () => {
      const res = await sendSupportEmailAction(storeSlug, {
        to: target,
        fromEmail: initialData.supportEmail || "support@presentique.in",
        subject: replySubject,
        body: `${inlineReply.trim()}\n\n--- On ${new Date(
          selectedEmail.createdAt
        ).toLocaleString()}, ${selectedEmail.fromAddress} wrote ---\n${
          selectedEmail.body
        }`,
        includeSignature: true,
        attachments: replyFiles,
        orderNumber: selectedEmail.orderNumber || undefined,
      });
      if (res.success) {
        setNotice({
          type: "success",
          text: `Reply sent to ${target}`,
        });
        setInlineReply("");
        setReplyFiles([]);
        setShowInlineReply(false);
        router.refresh();
      } else {
        setNotice({
          type: "error",
          text: res.error || "Failed to send reply.",
        });
      }
    });
  };

  const folderTabs: {
    id: FolderId;
    label: string;
    count: number;
    icon: typeof Inbox;
    activeClass: string;
    iconColor: string;
  }[] = [
    {
      id: "inbox",
      label: "Inbox",
      count: counts.inbox,
      icon: Inbox,
      activeClass: "bg-indigo-600 text-white shadow-sm shadow-indigo-500/25",
      iconColor: "text-indigo-500",
    },
    {
      id: "sent",
      label: "Sent",
      count: counts.sent,
      icon: Send,
      activeClass: "bg-sky-600 text-white shadow-sm shadow-sky-500/25",
      iconColor: "text-sky-500",
    },
    {
      id: "all",
      label: "All Mail",
      count: counts.all,
      icon: Mail,
      activeClass: "bg-violet-600 text-white shadow-sm shadow-violet-500/25",
      iconColor: "text-violet-500",
    },
    {
      id: "orders",
      label: "Orders",
      count: counts.orders,
      icon: Package,
      activeClass: "bg-amber-600 text-white shadow-sm shadow-amber-500/25",
      iconColor: "text-amber-500",
    },
    ...(counts.failed > 0
      ? [
          {
            id: "failed" as const,
            label: "Failed",
            count: counts.failed,
            icon: AlertTriangle,
            activeClass: "bg-rose-600 text-white shadow-sm shadow-rose-500/25",
            iconColor: "text-rose-500",
          },
        ]
      : []),
  ];

  const activeFolderLabel =
    folderTabs.find((t) => t.id === folder)?.label || "Inbox";

  const { main: mainBody, quoted: quotedBody } = useMemo(() => {
    if (!selectedEmail) return { main: "", quoted: null };
    return splitQuotedBody(selectedEmail.body);
  }, [selectedEmail]);

  return (
    <div className="relative flex flex-col h-[calc(100dvh-9.5rem)] lg:h-[calc(100dvh-2.75rem)] min-h-[480px] rounded-2xl border border-slate-200/90 bg-white shadow-[0_8px_30px_rgb(15,23,42,0.04)] overflow-hidden">
      {/* Lightweight Keyframes */}
      <style>{`
        @keyframes mailFadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes mailSlideUp {
          from { opacity: 0; transform: translateY(16px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .mail-fade-in {
          animation: mailFadeIn 220ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .mail-slide-up {
          animation: mailSlideUp 240ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
      `}</style>

      {/* Toast Notification Banner */}
      {notice && (
        <div
          className={`mail-fade-in px-4 py-2.5 text-xs sm:text-sm flex items-center justify-between gap-3 border-b shrink-0 ${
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
            onClick={() => setNotice(null)}
            className="text-xs font-semibold opacity-70 hover:opacity-100 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Unified Top Mail Header (Hidden on mobile while reading an email) */}
      <header
        className={`${
          selectedEmail ? "hidden lg:block" : "block"
        } border-b border-slate-200/80 bg-gradient-to-b from-indigo-50/45 via-white to-white shrink-0`}
      >
        {/* Row 1: Identity + Search + Actions */}
        <div className="px-3.5 sm:px-5 py-3 flex items-center justify-between gap-2.5">
          {/* Left: Branded Mailbox Identity */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-sm shadow-indigo-500/25 shrink-0">
              <Mail className="size-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-bold tracking-tight text-slate-900 truncate">
                  Email Inbox
                </h1>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/70 text-[10px] font-semibold leading-none">
                  <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(activeSupportEmail)}
                title="Click to copy support email"
                className="group flex items-center gap-1 text-[11px] text-slate-500 hover:text-indigo-600 transition max-w-[165px] sm:max-w-[260px]"
              >
                <span className="truncate">{activeSupportEmail}</span>
                {copiedText === activeSupportEmail ? (
                  <Check className="size-3 text-emerald-600 shrink-0" />
                ) : (
                  <Copy className="size-2.5 opacity-50 group-hover:opacity-100 shrink-0 transition" />
                )}
              </button>
            </div>
          </div>

          {/* Center: Desktop Search Bar */}
          <div className="hidden md:flex flex-1 max-w-md items-center gap-2 bg-slate-100/80 hover:bg-slate-100 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 border border-slate-200/60 focus-within:border-indigo-400 rounded-full px-3.5 h-9 transition-all duration-200">
            <Search className="size-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search in ${activeFolderLabel.toLowerCase()}...`}
              className="w-full bg-transparent text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="p-0.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {/* Right: Refresh + Gradient Compose */}
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRefresh}
              disabled={isPending}
              title="Refresh inbox"
              className="size-9 p-0 rounded-full text-slate-500 hover:text-indigo-600 hover:bg-indigo-50/80 transition active:scale-95"
            >
              <RefreshCw
                className={`size-4 ${isPending ? "animate-spin text-indigo-600" : ""}`}
              />
            </Button>
            <Button
              size="sm"
              onClick={openFreshCompose}
              className="h-9 px-3.5 sm:px-4 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white gap-1.5 font-semibold text-xs shadow-sm shadow-indigo-500/25 transition-all active:scale-[0.97]"
            >
              <PenSquare className="size-3.5" />
              <span>Compose</span>
            </Button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden px-3.5 pb-2.5">
          <div className="flex items-center gap-2 bg-slate-100/85 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 border border-slate-200/60 focus-within:border-indigo-400 rounded-xl px-3 h-9 transition-all">
            <Search className="size-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${activeFolderLabel.toLowerCase()}, sender, order #...`}
              className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none"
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
        </div>

        {/* Row 2: Clean Horizontal Folder Pills (Scrollbar Hidden) */}
        <div className="px-3.5 sm:px-5 pb-3 flex items-center justify-between gap-3">
          <nav className="flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {folderTabs.map((tab) => {
              const Icon = tab.icon;
              const active = folder === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFolder(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 active:scale-[0.97] ${
                    active
                      ? tab.activeClass
                      : "bg-slate-100/75 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                  }`}
                >
                  <Icon
                    className={`size-3.5 shrink-0 ${
                      active ? "text-white" : tab.iconColor
                    }`}
                  />
                  <span>{tab.label}</span>
                  <span
                    className={`ml-0.5 text-[10px] tabular-nums px-1.5 py-0.5 rounded-full leading-none ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-white text-slate-600 shadow-2xs"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </nav>

          <span className="hidden sm:inline-block text-[11px] font-medium text-slate-400 tabular-nums shrink-0">
            {filteredEmails.length}{" "}
            {filteredEmails.length === 1 ? "message" : "messages"}
          </span>
        </div>
      </header>

      {/* Main 2-Pane Split View: Message List + Reading Pane */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Pane: Message List */}
        <section
          className={`${
            selectedEmail ? "hidden lg:flex" : "flex"
          } flex-col w-full lg:w-[350px] xl:w-[390px] lg:border-r border-slate-200/80 bg-slate-50/30 shrink-0 min-h-0`}
        >
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 pb-20 lg:pb-4">
            {filteredEmails.length === 0 ? (
              <div className="mail-fade-in h-full flex flex-col items-center justify-center p-10 text-center">
                <div className="size-13 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center mb-3 ring-1 ring-indigo-100">
                  <Inbox className="size-6" />
                </div>
                <p className="text-sm font-semibold text-slate-800">
                  {search
                    ? "No matching emails"
                    : `Your ${activeFolderLabel.toLowerCase()} is empty`}
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-[230px]">
                  {search
                    ? "Try searching with a different email address, subject, or order number."
                    : "Customer inquiries and order updates will appear here automatically."}
                </p>
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="mt-3 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
                  >
                    Clear search
                  </button>
                )}
              </div>
            ) : (
              filteredEmails.map((msg) => {
                const isInbound = msg.direction === "inbound";
                const peerRaw = isInbound ? msg.fromAddress : msg.toAddress;
                const peer = parseAddress(peerRaw);
                const active = selectedId === msg.id;

                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => selectEmail(msg.id)}
                    className={`group relative w-full text-left px-4 py-3.5 flex items-start gap-3 transition-all duration-150 ${
                      active
                        ? "bg-indigo-50/75"
                        : "bg-white hover:bg-slate-50/90"
                    }`}
                  >
                    <span
                      className={`absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-gradient-to-b from-indigo-600 to-violet-600 transition-all duration-200 ${
                        active
                          ? "opacity-100 scale-y-100"
                          : "opacity-0 scale-y-50 group-hover:opacity-30"
                      }`}
                    />

                    <div
                      className={`size-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ring-1 transition-transform duration-150 group-hover:scale-105 ${
                        isInbound
                          ? getAvatarPalette(peer.email)
                          : "bg-gradient-to-br from-indigo-600 to-violet-600 text-white ring-indigo-500/20"
                      }`}
                    >
                      {getInitials(peerRaw)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`text-[13px] truncate ${
                            active
                              ? "font-bold text-indigo-950"
                              : "font-semibold text-slate-900"
                          }`}
                        >
                          {isInbound ? peer.name : `To: ${peer.name}`}
                        </p>
                        <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                          {formatListTime(msg.createdAt)}
                        </span>
                      </div>

                      <p className="text-[13px] font-medium text-slate-800 truncate mt-0.5">
                        {msg.subject || "(No subject)"}
                      </p>

                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {msg.body.replace(/\s+/g, " ").trim()}
                      </p>

                      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                        <StatusBadge status={msg.status} />
                        {msg.orderNumber && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200/80 text-[10px] font-semibold">
                            <Package className="size-2.5" />
                            #{msg.orderNumber}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Pane: Email Reader */}
        <main
          className={`${
            selectedEmail ? "flex" : "hidden lg:flex"
          } flex-1 flex-col min-w-0 min-h-0 bg-white`}
        >
          {selectedEmail ? (
            <div
              key={selectedEmail.id}
              className="mail-fade-in flex flex-col flex-1 min-h-0"
            >
              {/* Clean, Uncrowded Sticky Reader Toolbar */}
              <div className="h-13 px-3 sm:px-5 border-b border-slate-200/80 flex items-center justify-between gap-2 bg-slate-50/70 backdrop-blur-sm shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Back to list"
                    className="lg:hidden inline-flex items-center gap-1 px-2 py-1.5 rounded-full text-xs font-semibold text-slate-700 hover:bg-slate-200/60 transition active:scale-95 shrink-0"
                  >
                    <ArrowLeft className="size-4" />
                    <span>Back</span>
                  </button>

                  {/* Prev / Next Navigation + Position Counter */}
                  <div className="flex items-center gap-0.5 bg-white rounded-full border border-slate-200/80 p-0.5 shadow-2xs shrink-0">
                    <button
                      type="button"
                      disabled={selectedIndex <= 0}
                      onClick={() =>
                        selectedIndex > 0 &&
                        selectEmail(filteredEmails[selectedIndex - 1].id)
                      }
                      title="Newer email (K)"
                      className="p-1 rounded-full text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 disabled:opacity-30 disabled:pointer-events-none transition"
                    >
                      <ChevronLeft className="size-3.5" />
                    </button>
                    {selectedIndex !== -1 && (
                      <span className="px-1 text-[11px] font-medium text-slate-500 tabular-nums">
                        {selectedIndex + 1}/{filteredEmails.length}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={
                        selectedIndex === -1 ||
                        selectedIndex >= filteredEmails.length - 1
                      }
                      onClick={() =>
                        selectedIndex < filteredEmails.length - 1 &&
                        selectEmail(filteredEmails[selectedIndex + 1].id)
                      }
                      title="Older email (J)"
                      className="p-1 rounded-full text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 disabled:opacity-30 disabled:pointer-events-none transition"
                    >
                      <ChevronRight className="size-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleForward(selectedEmail)}
                    title="Forward email"
                    className="gap-1.5 rounded-full text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 h-8 w-8 sm:w-auto sm:px-3 p-0 text-xs transition shrink-0"
                  >
                    <Forward className="size-3.5" />
                    <span className="hidden sm:inline">Forward</span>
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => setShowInlineReply(true)}
                    className="gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white h-8 px-3 sm:px-3.5 text-xs shadow-sm shadow-indigo-500/20 transition active:scale-95 shrink-0"
                  >
                    <Reply className="size-3.5" />
                    <span>Reply</span>
                  </Button>
                </div>
              </div>

              {/* Scrollable Email Content */}
              <div className="flex-1 overflow-y-auto px-3.5 sm:px-7 py-4 sm:py-5 space-y-4 pb-24 lg:pb-8">
                {/* Subject + Status/Order Badges */}
                <div className="space-y-2">
                  <h2 className="text-base sm:text-xl font-bold tracking-tight text-slate-950 leading-snug break-words">
                    {selectedEmail.subject || "(No subject)"}
                  </h2>
                  <div className="flex items-center gap-2 flex-wrap">
                    <StatusBadge status={selectedEmail.status} />
                    {selectedEmail.orderNumber && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200/80 text-[11px] font-semibold">
                        <Package className="size-3" />
                        Order #{selectedEmail.orderNumber}
                      </span>
                    )}
                  </div>
                </div>

                {/* Sender & Recipient Metadata Card */}
                {(() => {
                  const from = parseAddress(selectedEmail.fromAddress);
                  const to = parseAddress(selectedEmail.toAddress);
                  return (
                    <div className="flex items-start justify-between gap-3 p-3 sm:p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70">
                      <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
                        <div
                          className={`size-9 sm:size-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ring-1 ${
                            selectedEmail.direction === "inbound"
                              ? getAvatarPalette(from.email)
                              : "bg-gradient-to-br from-indigo-600 to-violet-600 text-white ring-indigo-500/20"
                          }`}
                        >
                          {getInitials(selectedEmail.fromAddress)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-semibold text-slate-900">
                              {from.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(from.email)}
                              title="Click to copy email"
                              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-600 transition break-all"
                            >
                              <span>&lt;{from.email}&gt;</span>
                              {copiedText === from.email ? (
                                <Check className="size-3 text-emerald-600 shrink-0" />
                              ) : (
                                <Copy className="size-2.5 opacity-50 shrink-0" />
                              )}
                            </button>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            to{" "}
                            <span className="font-medium text-slate-700">
                              {to.email}
                            </span>
                          </p>
                          <p className="sm:hidden text-[11px] text-slate-400 mt-1">
                            {formatFullDate(selectedEmail.createdAt)}
                          </p>
                        </div>
                      </div>
                      <span className="hidden sm:block text-xs text-slate-400 shrink-0 pt-0.5">
                        {formatFullDate(selectedEmail.createdAt)}
                      </span>
                    </div>
                  );
                })()}

                {/* Email Body Card (with Rich / Plain Toggle when HTML exists) */}
                {responsiveHtmlDoc ? (
                  <div className="w-full rounded-2xl border border-slate-200/80 overflow-hidden bg-white shadow-2xs">
                    {/* Clean View Switcher Strip */}
                    <div className="px-3 py-2 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-400">
                        Email Content
                      </span>
                      <div className="inline-flex items-center rounded-full bg-slate-200/60 p-0.5 text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setViewMode("html")}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full transition ${
                            viewMode === "html"
                              ? "bg-white text-indigo-700 shadow-2xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          <Code2 className="size-3" />
                          Rich
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode("text")}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full transition ${
                            viewMode === "text"
                              ? "bg-white text-indigo-700 shadow-2xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          <FileText className="size-3" />
                          Plain
                        </button>
                      </div>
                    </div>

                    {viewMode === "html" ? (
                      <iframe
                        ref={iframeRef}
                        title="Email Content"
                        srcDoc={responsiveHtmlDoc}
                        sandbox="allow-same-origin"
                        onLoad={syncIframeHeight}
                        width="100%"
                        style={{
                          width: "100%",
                          height: `${iframeHeight}px`,
                          display: "block",
                          border: 0,
                        }}
                        className="w-full bg-white"
                      />
                    ) : (
                      <div className="p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed break-words">
                        {mainBody}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-slate-200/70 bg-white p-4 space-y-3">
                    <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed break-words">
                      {mainBody}
                    </div>

                    {quotedBody && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setShowQuoted((v) => !v)}
                          title={
                            showQuoted
                              ? "Hide quoted text"
                              : "Show trimmed content"
                          }
                          className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-indigo-50 text-slate-500 hover:text-indigo-600 transition"
                        >
                          <MoreHorizontal className="size-4" />
                        </button>
                        {showQuoted && (
                          <div className="mail-fade-in mt-3 pl-3 border-l-2 border-indigo-200 text-xs text-slate-500 whitespace-pre-wrap leading-relaxed break-words">
                            {quotedBody}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Inline Reply Composer */}
                {showInlineReply ? (
                  <form
                    onSubmit={handleSendInlineReply}
                    className="mail-slide-up rounded-2xl border border-indigo-200/80 bg-white shadow-md shadow-indigo-500/5 overflow-hidden"
                  >
                    <div className="px-4 py-2.5 bg-indigo-50/50 border-b border-indigo-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-slate-600 min-w-0">
                        <Reply className="size-3.5 text-indigo-600 shrink-0" />
                        <span className="truncate">
                          Replying to{" "}
                          <strong className="text-slate-900">
                            {selectedEmail.direction === "inbound"
                              ? selectedEmail.fromAddress
                              : selectedEmail.toAddress}
                          </strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowInlineReply(false)}
                        className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-white transition"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>

                    {/* 1-Click Quick Reply Chips */}
                    <div className="px-4 pt-2.5 flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                      <Sparkles className="size-3 text-indigo-500 shrink-0" />
                      {QUICK_REPLIES.map((qr) => (
                        <button
                          key={qr.label}
                          type="button"
                          onClick={() => setInlineReply(qr.text)}
                          className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 text-[11px] font-medium whitespace-nowrap transition"
                        >
                          {qr.label}
                        </button>
                      ))}
                    </div>

                    <textarea
                      ref={replyTextareaRef}
                      required
                      rows={5}
                      value={inlineReply}
                      onChange={(e) => setInlineReply(e.target.value)}
                      placeholder="Write your reply..."
                      className="w-full p-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none resize-y min-h-[120px]"
                    />

                    {replyFiles.length > 0 && (
                      <div className="px-4 pb-2 flex flex-wrap gap-1.5">
                        {replyFiles.map((f, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs text-slate-700"
                          >
                            {f.filename}
                            <button
                              type="button"
                              onClick={() =>
                                setReplyFiles((prev) => prev.filter((_, idx) => idx !== i))
                              }
                            >
                              <X className="size-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          ref={replyFileRef}
                          type="file"
                          multiple
                          className="hidden"
                          onChange={async (e) => {
                            if (e.target.files) {
                              const items = await filesToBase64(e.target.files);
                              setReplyFiles((prev) => [...prev, ...items]);
                            }
                          }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => replyFileRef.current?.click()}
                          className="gap-1.5 rounded-full text-xs shrink-0"
                        >
                          <Paperclip className="size-3.5" />
                          Attach
                        </Button>
                        <span className="text-[11px] text-slate-400 truncate">
                          From: {activeSupportEmail} (with logo signature)
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowInlineReply(false)}
                          className="rounded-full text-xs text-slate-500 hover:text-slate-800"
                        >
                          Discard
                        </Button>
                        <Button
                          type="submit"
                          size="sm"
                          disabled={isPending || !inlineReply.trim()}
                          className="gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white px-4 text-xs shadow-sm shadow-indigo-500/20 transition active:scale-95"
                        >
                          {isPending ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Send className="size-3.5" />
                          )}
                          Send Reply
                        </Button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="pt-1 flex items-center gap-2.5">
                    <Button
                      variant="outline"
                      onClick={() => setShowInlineReply(true)}
                      className="gap-2 rounded-full border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700 px-5 transition active:scale-95"
                    >
                      <Reply className="size-4" />
                      Reply
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => handleForward(selectedEmail)}
                      className="gap-2 rounded-full border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700 px-5 transition active:scale-95"
                    >
                      <Forward className="size-4" />
                      Forward
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => handleDelete(selectedEmail.id)}
                      className="gap-1.5 rounded-full text-rose-600 hover:bg-rose-50 hover:text-rose-700 px-3 transition active:scale-95"
                      title="Delete email"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="mail-fade-in flex-1 flex flex-col items-center justify-center p-10 text-center bg-gradient-to-b from-slate-50/40 to-white">
              <div className="size-16 rounded-2xl bg-gradient-to-br from-indigo-50 to-violet-50 text-indigo-600 flex items-center justify-center mb-4 ring-1 ring-indigo-100 shadow-xs">
                <Mail className="size-7" />
              </div>
              <p className="text-base font-semibold text-slate-800">
                Select a conversation
              </p>
              <p className="text-xs text-slate-500 mt-1.5 max-w-xs leading-relaxed">
                Pick an email from the list to read or reply, or use keyboard
                shortcuts to move faster.
              </p>
              <div className="mt-5 flex items-center gap-3 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 font-mono text-[10px] text-slate-600 shadow-2xs">
                    C
                  </kbd>
                  Compose
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 font-mono text-[10px] text-slate-600 shadow-2xs">
                    J
                  </kbd>
                  /
                  <kbd className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 font-mono text-[10px] text-slate-600 shadow-2xs">
                    K
                  </kbd>
                  Navigate
                </span>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Compose Window: Full-Screen Sheet on Mobile, Docked Floating Window on Desktop */}
      {composeOpen && (
        <>
          {/* Mobile Full-Screen Composer */}
          <form
            onSubmit={handleSendCompose}
            className="mail-slide-up sm:hidden fixed inset-0 z-50 bg-white flex flex-col"
          >
            <div className="h-14 px-3 border-b border-slate-200 bg-gradient-to-r from-indigo-50/60 to-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="p-2 rounded-full text-slate-600 hover:bg-slate-100"
                >
                  <ArrowLeft className="size-5" />
                </button>
                <span className="font-semibold text-sm text-slate-900">
                  New Email
                </span>
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-4 shadow-sm shadow-indigo-500/20"
              >
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-3.5" />
                )}
                Send
              </Button>
            </div>

            <div className="flex-1 flex flex-col overflow-y-auto">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3 text-sm">
                <span className="text-slate-400 w-14 shrink-0">From</span>
                <select
                  value={fromEmail}
                  onChange={(e) => setFromEmail(e.target.value)}
                  className="flex-1 text-slate-700 font-medium outline-none bg-transparent truncate"
                >
                  {Array.from(
                    new Set([
                      initialData.supportEmail || "support@presentique.in",
                      initialData.customFromEmail || "updates@presentique.in",
                    ])
                  ).map((addr) => (
                    <option key={addr} value={addr}>
                      {addr}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowCcBcc((v) => !v)}
                  className="text-xs font-medium text-indigo-600 shrink-0"
                >
                  Cc/Bcc
                </button>
              </div>
              <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3 text-sm">
                <label htmlFor="m-to" className="text-slate-400 w-14 shrink-0">
                  To
                </label>
                <input
                  id="m-to"
                  type="text"
                  required
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  placeholder="customer@example.com"
                  className="flex-1 outline-none text-slate-900"
                />
              </div>
              {showCcBcc && (
                <>
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3 text-sm">
                    <span className="text-slate-400 w-14 shrink-0">Cc</span>
                    <input
                      type="text"
                      value={ccEmail}
                      onChange={(e) => setCcEmail(e.target.value)}
                      placeholder="Optional Cc"
                      className="flex-1 outline-none text-slate-900"
                    />
                  </div>
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3 text-sm">
                    <span className="text-slate-400 w-14 shrink-0">Bcc</span>
                    <input
                      type="text"
                      value={bccEmail}
                      onChange={(e) => setBccEmail(e.target.value)}
                      placeholder="Optional Bcc"
                      className="flex-1 outline-none text-slate-900"
                    />
                  </div>
                </>
              )}
              <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3 text-sm">
                <label
                  htmlFor="m-subject"
                  className="text-slate-400 w-14 shrink-0"
                >
                  Subject
                </label>
                <input
                  id="m-subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Email subject"
                  className="flex-1 outline-none text-slate-900"
                />
              </div>
              <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3 text-sm">
                <label
                  htmlFor="m-order"
                  className="text-slate-400 w-14 shrink-0"
                >
                  Order #
                </label>
                <input
                  id="m-order"
                  type="text"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="Optional (e.g. ORD-5F81EB)"
                  className="flex-1 outline-none text-slate-900"
                />
              </div>
              <textarea
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your message..."
                className="flex-1 w-full p-4 text-sm text-slate-900 outline-none resize-none min-h-[200px]"
              />
              {composeFiles.length > 0 && (
                <div className="px-4 pb-2 flex flex-wrap gap-1.5">
                  {composeFiles.map((f, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs text-slate-700"
                    >
                      {f.filename}
                      <button
                        type="button"
                        onClick={() =>
                          setComposeFiles((prev) => prev.filter((_, idx) => idx !== i))
                        }
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="px-4 py-2.5 border-t border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => composeFileRef.current?.click()}
                  className="gap-1.5 rounded-full text-xs"
                >
                  <Paperclip className="size-3.5" />
                  Attach
                </Button>
                <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeSignature}
                    onChange={(e) => setIncludeSignature(e.target.checked)}
                  />
                  Logo signature
                </label>
              </div>
            </div>
          </form>

          {/* Desktop Docked Floating Composer */}
          <form
            onSubmit={handleSendCompose}
            className={`mail-slide-up hidden sm:flex fixed bottom-0 right-6 z-50 flex-col bg-white rounded-t-2xl shadow-2xl shadow-slate-900/15 border border-slate-200/90 overflow-hidden transition-all duration-200 ${
              composeMinimized
                ? "w-72"
                : composeMaximized
                  ? "w-[680px] max-w-[calc(100vw-3rem)]"
                  : "w-[500px] max-w-[calc(100vw-3rem)]"
            }`}
          >
            <div
              onClick={() => composeMinimized && setComposeMinimized(false)}
              className="px-4 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white flex items-center justify-between gap-2 cursor-pointer select-none"
            >
              <span className="text-xs font-semibold truncate">
                {subject.trim() || "New Message"}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setComposeMinimized((v) => !v);
                  }}
                  title={composeMinimized ? "Restore" : "Minimize"}
                  className="p-1 rounded-md hover:bg-white/15 transition"
                >
                  <Minimize2 className="size-3.5" />
                </button>
                {!composeMinimized && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setComposeMaximized((v) => !v);
                    }}
                    title={composeMaximized ? "Default size" : "Expand"}
                    className="p-1 rounded-md hover:bg-white/15 transition"
                  >
                    <Maximize2 className="size-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setComposeOpen(false);
                    setComposeMinimized(false);
                  }}
                  title="Close"
                  className="p-1 rounded-md hover:bg-white/15 transition"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </div>

            {!composeMinimized && (
              <>
                <div className="px-4 divide-y divide-slate-100">
                  <div className="py-2 flex items-center gap-2 text-xs text-slate-500">
                    <span className="w-12 shrink-0">From</span>
                    <select
                      value={fromEmail}
                      onChange={(e) => setFromEmail(e.target.value)}
                      className="flex-1 text-slate-800 font-medium outline-none bg-transparent truncate"
                    >
                      {Array.from(
                        new Set([
                          initialData.supportEmail || "support@presentique.in",
                          initialData.customFromEmail || "updates@presentique.in",
                        ])
                      ).map((addr) => (
                        <option key={addr} value={addr}>
                          {addr}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowCcBcc((v) => !v)}
                      className="text-xs font-medium text-indigo-600 hover:underline shrink-0"
                    >
                      Cc / Bcc
                    </button>
                  </div>
                  <div className="py-2 flex items-center gap-2 text-sm">
                    <span className="text-xs text-slate-500 w-12 shrink-0">
                      To
                    </span>
                    <input
                      type="text"
                      required
                      value={toEmail}
                      onChange={(e) => setToEmail(e.target.value)}
                      placeholder="customer@example.com"
                      className="flex-1 outline-none text-slate-900 text-sm"
                    />
                  </div>
                  {showCcBcc && (
                    <>
                      <div className="py-2 flex items-center gap-2 text-sm">
                        <span className="text-xs text-slate-500 w-12 shrink-0">
                          Cc
                        </span>
                        <input
                          type="text"
                          value={ccEmail}
                          onChange={(e) => setCcEmail(e.target.value)}
                          placeholder="Optional Cc"
                          className="flex-1 outline-none text-slate-900 text-sm"
                        />
                      </div>
                      <div className="py-2 flex items-center gap-2 text-sm">
                        <span className="text-xs text-slate-500 w-12 shrink-0">
                          Bcc
                        </span>
                        <input
                          type="text"
                          value={bccEmail}
                          onChange={(e) => setBccEmail(e.target.value)}
                          placeholder="Optional Bcc"
                          className="flex-1 outline-none text-slate-900 text-sm"
                        />
                      </div>
                    </>
                  )}
                  <div className="py-2 flex items-center gap-2 text-sm">
                    <span className="text-xs text-slate-500 w-12 shrink-0">
                      Subject
                    </span>
                    <input
                      type="text"
                      required
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Subject"
                      className="flex-1 outline-none text-slate-900 text-sm"
                    />
                  </div>
                  <div className="py-2 flex items-center gap-2 text-sm">
                    <span className="text-xs text-slate-500 w-12 shrink-0">
                      Order #
                    </span>
                    <input
                      type="text"
                      value={orderNumber}
                      onChange={(e) => setOrderNumber(e.target.value)}
                      placeholder="Optional order reference"
                      className="flex-1 outline-none text-slate-900 text-sm"
                    />
                  </div>
                </div>

                <textarea
                  required
                  rows={composeMaximized ? 13 : 8}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write your email..."
                  className="w-full px-4 py-3 text-sm text-slate-900 outline-none resize-none border-t border-slate-100"
                />

                {composeFiles.length > 0 && (
                  <div className="px-4 pb-2 flex flex-wrap gap-1.5">
                    {composeFiles.map((f, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs text-slate-700"
                      >
                        {f.filename}
                        <button
                          type="button"
                          onClick={() =>
                            setComposeFiles((prev) => prev.filter((_, idx) => idx !== i))
                          }
                        >
                          <X className="size-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="px-4 py-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeSignature}
                      onChange={(e) => setIncludeSignature(e.target.checked)}
                    />
                    Include PRESENTIQUE™ logo signature
                  </label>
                </div>

                <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Button
                      type="submit"
                      disabled={isPending}
                      className="gap-2 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white px-5 h-9 text-xs font-semibold shadow-sm shadow-indigo-500/20 transition active:scale-95"
                    >
                      {isPending ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Send className="size-3.5" />
                      )}
                      Send
                    </Button>
                    <input
                      ref={composeFileRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={async (e) => {
                        if (e.target.files) {
                          const items = await filesToBase64(e.target.files);
                          setComposeFiles((prev) => [...prev, ...items]);
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => composeFileRef.current?.click()}
                      className="gap-1.5 rounded-full text-xs"
                    >
                      <Paperclip className="size-3.5" />
                      Attach
                    </Button>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setComposeOpen(false);
                      setComposeMinimized(false);
                    }}
                    className="text-slate-500 hover:text-rose-600 text-xs"
                  >
                    Discard
                  </Button>
                </div>
              </>
            )}
          </form>
        </>
      )}
    </div>
  );
}