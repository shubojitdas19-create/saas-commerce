"use client";

import { useState, useEffect, useRef } from "react";
import { Send, Loader2, ExternalLink, MessageSquareReply, CheckCircle2, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sendHandoverWhatsAppAction } from "./actions";
import type { TenantStoreRecord } from "./launch-email-modal";
import { useUploadThing } from "@/lib/uploadthing";

interface HandoverWhatsAppModalProps {
  store: TenantStoreRecord | null;
  isOpen: boolean;
  onClose: () => void;
}

const DEFAULT_HEADER_IMG =
  "https://juip68hrv7.ufs.sh/f/rbcDy8QRznHhYkVlwbn7jNqR1Dek5wYWI98FLUM0ZlKoCsBV";

const MAX_META_IMAGE_BYTES = 4.5 * 1024 * 1024;
const MAX_DIMENSION_PX = 1600;

/**
 * Compresses large images client-side using a high-quality canvas pass
 * so Meta WhatsApp's 5 MB header limit is respected without visible quality loss.
 */
async function compressImageForMeta(file: File): Promise<File> {
  if (file.size <= MAX_META_IMAGE_BYTES && (file.type === "image/jpeg" || file.type === "image/png")) {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(bitmap.width, bitmap.height));
  const targetWidth = Math.round(bitmap.width * scale);
  const targetHeight = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
  bitmap.close();

  const baseName = file.name.replace(/\.[^.]+$/, "");
  for (const quality of [0.92, 0.86, 0.8, 0.72]) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality)
    );
    if (blob && (blob.size <= MAX_META_IMAGE_BYTES || quality === 0.72)) {
      return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
    }
  }

  return file;
}

export function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="#25D366" />
      <path
        fill="#FFFFFF"
        d="M23.1 19.3c-.3-.2-1.8-.9-2.1-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6.1-.1.3-.3.5-.5.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.2-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.3-.6-.4z"
      />
    </svg>
  );
}

export function HandoverWhatsAppModal({
  store,
  isOpen,
  onClose,
}: HandoverWhatsAppModalProps) {
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [toPhone, setToPhone] = useState("");
  const [clientName, setClientName] = useState("");
  const [storeName, setStoreName] = useState("");
  const [liveStoreUrl, setLiveStoreUrl] = useState("");
  const [adminPortalSuffix, setAdminPortalSuffix] = useState("");
  const [headerImageUrl, setHeaderImageUrl] = useState(DEFAULT_HEADER_IMG);

  const { startUpload } = useUploadThing("whatsappHeaderImage", {
    onClientUploadComplete: (res) => {
      setIsUploading(false);
      const uploadedUrl = res?.[0]?.ufsUrl || res?.[0]?.url;
      if (uploadedUrl) {
        setHeaderImageUrl(uploadedUrl);
        toast.success("Banner image uploaded & ready for Meta!");
      } else {
        toast.error("Upload completed but no URL was returned.");
      }
    },
    onUploadError: (error) => {
      setIsUploading(false);
      toast.error(`Upload failed: ${error.message}`);
    },
  });

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsUploading(true);
    try {
      const processed = await compressImageForMeta(file);
      if (processed.size < file.size) {
        const origMb = (file.size / (1024 * 1024)).toFixed(2);
        const nextMb = (processed.size / (1024 * 1024)).toFixed(2);
        toast.info(`Optimized image (${origMb} MB → ${nextMb} MB) for Meta…`);
      }
      await startUpload([processed]);
    } catch (err: any) {
      setIsUploading(false);
      toast.error(err?.message || "Failed to process image before upload.");
    }
  };

  useEffect(() => {
    if (store && isOpen) {
      const hasCustomDomain = Boolean(store.customDomain && store.customDomain.trim() !== "");
      const resolvedStoreUrl = hasCustomDomain
        ? store.customDomain!.startsWith("http")
          ? store.customDomain!
          : `https://${store.customDomain!}`
        : `https://${store.slug}.vanij.app`;

      setToPhone("");
      setClientName(store.ownerName || "Valued Merchant");
      setStoreName(store.name || "");
      setLiveStoreUrl(resolvedStoreUrl);
      setAdminPortalSuffix(`${store.slug}/login`);
      setHeaderImageUrl(DEFAULT_HEADER_IMG);
    }
  }, [store, isOpen]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toPhone.trim() || !storeName.trim() || !liveStoreUrl.trim()) {
      toast.error("Please fill in the recipient phone number, store name, and live URL.");
      return;
    }

    setIsSending(true);
    try {
      const res = await sendHandoverWhatsAppAction({
        toPhone,
        clientName,
        storeName,
        liveStoreUrl,
        adminPortalSuffix,
        headerImageUrl,
      });

      if (res.success) {
        toast.success(`Handover WhatsApp sent to ${res.to || toPhone}!`);
        onClose();
      } else {
        toast.error(res.error || "Failed to send WhatsApp message.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Unexpected error while sending WhatsApp message.");
    } finally {
      setIsSending(false);
    }
  };

  const cleanSuffix = adminPortalSuffix.trim().replace(/^\/+/, "");

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isSending && onClose()}>
      <DialogContent className="sm:max-w-[820px] p-0 bg-white border-zinc-200 shadow-2xl rounded-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <DialogHeader className="px-6 py-4 border-b border-zinc-100 bg-zinc-950 text-white shrink-0">
          <div className="flex items-center gap-2 text-emerald-400 text-[11px] font-semibold uppercase tracking-wider">
            <WhatsAppIcon className="h-4 w-4" />
            <span>Official WhatsApp Handover • store_live_handover</span>
          </div>
          <DialogTitle className="text-base sm:text-lg font-bold tracking-tight text-white mt-1">
            Send Store Live WhatsApp — {store?.name}
          </DialogTitle>
          <DialogDescription className="text-xs text-zinc-400">
            Dispatches your approved <code className="text-zinc-200">store_live_handover</code> utility template via Vanij Official (+1 555-807-5978).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSend} className="flex flex-col flex-1 overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 overflow-y-auto">
            {/* Left: Form Inputs */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-zinc-700">
                  Merchant WhatsApp Number <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="tel"
                  placeholder="+91 9876543210"
                  value={toPhone}
                  onChange={(e) => setToPhone(e.target.value)}
                  className="bg-zinc-50/70 border-zinc-200 text-sm"
                  required
                  disabled={isSending}
                />
                <p className="text-[11px] text-zinc-400">
                  Enter 10-digit Indian mobile (auto-prefixed +91) or include country code.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-zinc-700">
                  Merchant Name <span className="text-zinc-400 font-normal">({"{{1}}"})</span>
                </Label>
                <Input
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Rahul"
                  className="bg-zinc-50/70 border-zinc-200 text-sm"
                  required
                  disabled={isSending}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-zinc-700">
                  Store Name <span className="text-zinc-400 font-normal">({"{{2}}"})</span>
                </Label>
                <Input
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Rabines Stores"
                  className="bg-zinc-50/70 border-zinc-200 text-sm"
                  required
                  disabled={isSending}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-zinc-700">
                  Live Storefront URL <span className="text-zinc-400 font-normal">({"{{3}}"})</span>
                </Label>
                <Input
                  value={liveStoreUrl}
                  onChange={(e) => setLiveStoreUrl(e.target.value)}
                  placeholder="https://rabinesstores.in"
                  className="bg-zinc-50/70 border-zinc-200 text-sm"
                  required
                  disabled={isSending}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-zinc-700">
                  Admin Portal Button Path <span className="text-zinc-400 font-normal">(vanij.ninthwave.in/…)</span>
                </Label>
                <Input
                  value={adminPortalSuffix}
                  onChange={(e) => setAdminPortalSuffix(e.target.value)}
                  placeholder="rabines-stores/login"
                  className="bg-zinc-50/70 border-zinc-200 text-sm font-mono"
                  required
                  disabled={isSending}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-medium text-zinc-700">Header Image (PNG/JPG)</Label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleFileSelected}
                    disabled={isSending || isUploading}
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={isSending || isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-7 px-2.5 text-[11px] font-medium bg-zinc-900 text-white hover:bg-zinc-800 rounded-md gap-1.5"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Uploading…
                      </>
                    ) : (
                      <>
                        <Upload className="h-3 w-3" />
                        Upload Image
                      </>
                    )}
                  </Button>
                </div>
                <Input
                  value={headerImageUrl}
                  onChange={(e) => setHeaderImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="bg-zinc-50/70 border-zinc-200 text-xs font-mono"
                  disabled={isSending || isUploading}
                />
                <p className="text-[11px] text-zinc-400">
                  Auto-optimizes images over 4.5 MB to a high-quality Meta-ready JPG/PNG URL.
                </p>
              </div>
            </div>

            {/* Right: Live WhatsApp Preview */}
            <div className="rounded-xl bg-[#efeae2] p-4 border border-zinc-200 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-zinc-600 font-medium pb-1">
                  <span className="flex items-center gap-1.5">
                    <WhatsAppIcon className="h-3.5 w-3.5" />
                    Vanij Official
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full text-[10px] font-semibold">
                    <CheckCircle2 className="h-3 w-3" /> APPROVED
                  </span>
                </div>

                <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-zinc-200/80 max-w-[320px]">
                  {headerImageUrl && (
                    <div className="bg-zinc-950 flex items-center justify-center p-4">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={headerImageUrl}
                        alt="Vanij Header"
                        className="h-24 w-24 object-contain rounded-lg"
                      />
                    </div>
                  )}

                  <div className="p-3.5 text-[13px] text-zinc-800 space-y-2.5 leading-relaxed">
                    <p>Hello {clientName || "{{1}}"},</p>
                    <p>
                      Thank you for working with us. Your store,{" "}
                      <strong>{storeName || "{{2}}"}</strong>, has been successfully set up and is
                      now live at{" "}
                      <span className="text-sky-600 underline break-all">
                        {liveStoreUrl || "{{3}}"}
                      </span>
                      .
                    </p>
                    <p>
                      Your admin portal is ready to use. Please reply here if you need any
                      assistance getting started.
                    </p>
                    <p className="text-[11px] text-zinc-400 pt-1">
                      Powered by Vanij · Ninthwave Technologies
                    </p>
                  </div>

                  <div className="border-t border-zinc-100 divide-y divide-zinc-100 text-center text-xs font-medium text-sky-600">
                    <div className="py-2.5 px-3 flex items-center justify-center gap-1.5">
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Open Admin Portal</span>
                    </div>
                    <div className="py-2.5 px-3 flex items-center justify-center gap-1.5">
                      <MessageSquareReply className="h-3.5 w-3.5" />
                      <span>Need Assistance</span>
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-zinc-500 mt-3 truncate">
                Button URL: https://vanij.ninthwave.in/{cleanSuffix}
              </p>
            </div>
          </div>

          <DialogFooter className="px-6 py-4 border-t border-zinc-100 bg-zinc-50/70 shrink-0 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSending}
              className="text-xs bg-white"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSending || isUploading}
              className="text-xs bg-[#25D366] hover:bg-[#1ebe5d] text-white font-semibold gap-1.5 shadow-sm"
            >
              {isSending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Sending…
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  Send Handover WhatsApp
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
