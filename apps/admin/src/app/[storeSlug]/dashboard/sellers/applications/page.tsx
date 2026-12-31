"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  Mail,
  Phone,
  MapPin,
  Loader2,
  UserPlus,
  MessageCircle,
  ExternalLink,
  Sprout,
  Calendar,
  ShieldCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  getSellerApplicationsAction,
  updateApplicationStatusAction,
  approveAndOnboardSellerAction,
  getDecryptedAadhaarAction,
} from "./actions";

export default function ApplicationsPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = use(params);
  const [applications, setApplications] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [kycModal, setKycModal] = useState<{
    open: boolean;
    businessName: string;
    aadhaarNumber: string | null;
    aadhaarDocUrl: string | null;
    termsAcceptedAt: string | null;
  } | null>(null);
  const [kycLoadingId, setKycLoadingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"active" | "rejected">("active");
  const [rejectModal, setRejectModal] = useState<{
    id: string;
    businessName: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [onboardCreds, setOnboardCreds] = useState<{
    name: string;
    sellerCode: string;
    loginEmail: string;
    tempPassword: string | null;
    portalUrl: string;
  } | null>(null);

  const handleViewKyc = async (appId: string, businessName: string) => {
    setKycLoadingId(appId);
    const res = await getDecryptedAadhaarAction(storeSlug, appId);
    setKycLoadingId(null);
    if (res.success && res.data) {
      setKycModal({
        open: true,
        businessName,
        aadhaarNumber: res.data.aadhaarNumber,
        aadhaarDocUrl: res.data.aadhaarDocUrl,
        termsAcceptedAt: res.data.termsAcceptedAt,
      });
    } else {
      toast.error(res.error || "Unable to load KYC details.");
    }
  };

  const loadApplications = async () => {
    setIsLoading(true);
    const res = await getSellerApplicationsAction(storeSlug);
    if (res.success && res.data) {
      setApplications(res.data);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadApplications();
  }, [storeSlug]);

  const handleApprove = async (id: string, name: string) => {
    setProcessingId(id);
    const res = await approveAndOnboardSellerAction(storeSlug, id);
    if (res.success) {
      toast.success(`Application approved! "${name}" added to Sellers Directory.`);
      if (res.loginEmail && res.portalUrl) {
        setOnboardCreds({
          name,
          sellerCode: res.sellerCode || "",
          loginEmail: res.loginEmail,
          tempPassword: res.tempPassword || null,
          portalUrl: res.portalUrl,
        });
      }
      await loadApplications();
    } else {
      toast.error(res.error || "Failed to onboard applicant.");
    }
    setProcessingId(null);
  };

  const handleOpenReject = (id: string, businessName: string) => {
    setRejectReason("");
    setRejectModal({ id, businessName });
  };

  const handleConfirmReject = async () => {
    if (!rejectModal) return;
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      toast.error("Please enter a rejection reason.");
      return;
    }
    setProcessingId(rejectModal.id);
    const res = await updateApplicationStatusAction(storeSlug, rejectModal.id, "rejected", trimmed);
    if (res.success) {
      toast.info(`Application rejected and moved to Rejected tab.`);
      setRejectModal(null);
      setRejectReason("");
      await loadApplications();
    } else {
      toast.error(res.error || "Failed to reject application.");
    }
    setProcessingId(null);
  };

  const handleReopen = async (id: string) => {
    setProcessingId(id);
    const res = await updateApplicationStatusAction(storeSlug, id, "pending");
    if (res.success) {
      toast.success("Application moved back to Pending.");
      await loadApplications();
    } else {
      toast.error(res.error || "Failed to reopen application.");
    }
    setProcessingId(null);
  };

  const pendingCount = applications.filter(
    (a) => a.status === "pending" || a.status === "reviewed"
  ).length;
  const activeApplications = applications.filter((a) => a.status !== "rejected");
  const rejectedApplications = applications.filter((a) => a.status === "rejected");
  const visibleApplications =
    activeTab === "rejected" ? rejectedApplications : activeApplications;

  return (
    <div className="w-full space-y-6">
      {/* Top Header - Full Width */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            href={`/${storeSlug}/dashboard/sellers`}
            className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-950 mb-2 transition-colors font-medium"
          >
            <ArrowLeft className="size-3.5" /> Back to Sellers Directory
          </Link>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950">
              Partner Inbound Applications
            </h1>
            <Badge className="bg-purple-50 text-purple-700 border border-purple-200 text-xs font-semibold">
              Storefront /sell
            </Badge>
            {pendingCount > 0 && (
              <Badge className="bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold">
                {pendingCount} Pending Review
              </Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1">
            Review submissions from nurseries and growers who applied through your storefront collective.
          </p>
        </div>
      </div>

      {/* Main Container - Full Width */}
      <Card className="shadow-xs border-zinc-200/80 bg-white overflow-hidden">
        <CardHeader className="pb-3 border-b border-zinc-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <CardTitle className="text-base sm:text-lg font-semibold text-zinc-950 flex items-center gap-2">
            Applicant Submissions
            <span className="text-xs font-normal text-zinc-400">({visibleApplications.length} shown)</span>
          </CardTitle>
          <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab("active")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                activeTab === "active"
                  ? "bg-white text-zinc-950 shadow-2xs"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              Applications ({activeApplications.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("rejected")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                activeTab === "rejected"
                  ? "bg-white text-rose-700 shadow-2xs"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              Rejected ({rejectedApplications.length})
            </button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="h-44 flex flex-col items-center justify-center text-center p-6">
              <Loader2 className="size-6 animate-spin text-zinc-400 mb-2" />
              <p className="text-xs text-zinc-500">Loading partner applications...</p>
            </div>
          ) : visibleApplications.length === 0 ? (
            <div className="h-44 flex flex-col items-center justify-center text-center p-6 text-zinc-500 text-xs space-y-1">
              <Sprout className="size-8 text-zinc-300 stroke-[1.5]" />
              <p className="font-medium text-zinc-700">
                {activeTab === "rejected" ? "No rejected applications" : "No active applications"}
              </p>
              <p className="text-zinc-400 text-[11px]">
                {activeTab === "rejected"
                  ? "Rejected grower applications and their reasons will appear here."
                  : "Submissions from your storefront /sell page will appear here."}
              </p>
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE VIEW (Visible on tablet & desktop) */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader className="bg-zinc-50/60">
                    <TableRow className="border-b border-zinc-100">
                      <TableHead className="pl-6">Applicant & Nursery</TableHead>
                      <TableHead>Type & Specialties</TableHead>
                      <TableHead>Contact Info</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right pr-6">Decision Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-zinc-100">
                    {visibleApplications.map((app) => {
                      const isBusy = processingId === app.id;
                      const specialties = Array.isArray(app.specialties)
                        ? app.specialties.join(", ")
                        : "";

                      return (
                        <TableRow key={app.id} className="hover:bg-zinc-50/80 transition-colors">
                          <TableCell className="pl-6 py-4">
                            <p className="font-semibold text-zinc-900 text-sm leading-tight">{app.businessName}</p>
                            <p className="text-xs text-zinc-500 mt-0.5">Owner: {app.ownerName}</p>
                          </TableCell>

                          <TableCell className="py-4">
                            <p className="text-xs font-medium text-zinc-800">
                              {app.businessType || "Boutique Grower"}
                            </p>
                            {specialties && (
                              <p className="text-[11px] text-zinc-500 truncate max-w-[220px] mt-0.5">
                                {specialties}
                              </p>
                            )}
                          </TableCell>

                          <TableCell className="py-4">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-mono text-zinc-800">{app.phone}</span>
                              <a
                                href={`https://wa.me/${app.phone ? app.phone.replace(/[^0-9]/g, "") : ""}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-emerald-600 hover:text-emerald-700"
                                title="Chat on WhatsApp"
                              >
                                <MessageCircle className="size-3.5" />
                              </a>
                            </div>
                            <p className="text-[11px] text-zinc-500 mt-0.5">{app.email}</p>
                          </TableCell>

                          <TableCell className="py-4">
                            <p className="text-xs text-zinc-700 font-medium">
                              {app.city || "Local"}
                            </p>
                            <p className="text-[11px] text-zinc-400">
                              {app.pincode ? `PIN: ${app.pincode}` : ""}
                            </p>
                          </TableCell>

                          <TableCell className="py-4">
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-medium uppercase tracking-wider ${
                                app.status === "approved"
                                  ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                                  : app.status === "rejected"
                                  ? "text-rose-700 bg-rose-50 border-rose-200"
                                  : "text-amber-700 bg-amber-50 border-amber-200"
                              }`}
                            >
                              {app.status}
                            </Badge>
                            {app.status === "rejected" && app.rejectionReason && (
                              <p className="text-[11px] text-rose-600 mt-1 max-w-[200px] leading-snug">
                                Reason: {app.rejectionReason}
                              </p>
                            )}
                          </TableCell>

                          <TableCell className="text-right pr-6 py-4 space-x-1.5">
                            {(app.photos as any)?.kyc && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs border-zinc-200 text-zinc-700"
                                disabled={kycLoadingId === app.id}
                                onClick={() => handleViewKyc(app.id, app.businessName)}
                              >
                                {kycLoadingId === app.id ? (
                                  <Loader2 className="size-3 animate-spin" />
                                ) : (
                                  <>
                                    <ShieldCheck className="size-3.5 mr-1 text-emerald-600" /> View KYC
                                  </>
                                )}
                              </Button>
                            )}
                            {app.status === "pending" || app.status === "reviewed" ? (
                              <>
                                <Button
                                  size="sm"
                                  className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-2xs"
                                  disabled={isBusy}
                                  onClick={() => handleApprove(app.id, app.businessName)}
                                >
                                  {isBusy ? (
                                    <Loader2 className="size-3 animate-spin" />
                                  ) : (
                                    <>
                                      <UserPlus className="size-3.5 mr-1" /> Onboard
                                    </>
                                  )}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 text-xs text-rose-600 hover:bg-rose-50 border-rose-200"
                                  disabled={isBusy}
                                  onClick={() => handleOpenReject(app.id, app.businessName)}
                                >
                                  Reject
                                </Button>
                              </>
                            ) : app.status === "approved" && !app.hasSellerProfile ? (
                              <>
                                <Button
                                  size="sm"
                                  className="h-8 text-xs bg-amber-600 hover:bg-amber-700 text-white font-medium shadow-2xs"
                                  disabled={isBusy}
                                  onClick={() => handleApprove(app.id, app.businessName)}
                                >
                                  {isBusy ? (
                                    <Loader2 className="size-3 animate-spin" />
                                  ) : (
                                    <>
                                      <UserPlus className="size-3.5 mr-1" /> Complete Onboarding
                                    </>
                                  )}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 text-xs text-rose-600 hover:bg-rose-50 border-rose-200"
                                  disabled={isBusy}
                                  onClick={() => handleOpenReject(app.id, app.businessName)}
                                >
                                  Reject
                                </Button>
                              </>
                            ) : app.status === "rejected" ? (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs text-zinc-700 border-zinc-200"
                                disabled={isBusy}
                                onClick={() => handleReopen(app.id)}
                              >
                                Reopen
                              </Button>
                            ) : (
                              <span className="text-xs text-zinc-400 italic">Onboarded</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* MOBILE CARDS VIEW (Clean, app-like native cards on smartphones) */}
              <div className="md:hidden divide-y divide-zinc-100">
                {visibleApplications.map((app) => {
                  const isBusy = processingId === app.id;
                  const specialties = Array.isArray(app.specialties) ? app.specialties : [];
                  const cleanPhone = app.phone ? app.phone.replace(/[^0-9]/g, "") : "";

                  return (
                    <div key={app.id} className="p-4 space-y-3.5 bg-white">
                      {/* Top Row: Business Name + Owner + Status */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-zinc-950 text-base leading-tight truncate">
                            {app.businessName}
                          </h3>
                          <p className="text-xs text-zinc-500 mt-0.5">
                            Applicant: <span className="font-medium text-zinc-700">{app.ownerName}</span>
                          </p>
                        </div>

                        <Badge
                          variant="outline"
                          className={`text-[10px] font-medium uppercase tracking-wider shrink-0 ${
                            app.status === "approved"
                              ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                              : app.status === "rejected"
                              ? "text-rose-700 bg-rose-50 border-rose-200"
                              : "text-amber-700 bg-amber-50 border-amber-200"
                          }`}
                        >
                          {app.status}
                        </Badge>
                      </div>

                      {/* Location & Business Type */}
                      <div className="flex items-center gap-2 text-xs flex-wrap">
                        <span className="inline-flex items-center gap-1 bg-zinc-100 text-zinc-800 px-2.5 py-1 rounded-md text-[11px] font-medium">
                          <MapPin className="size-3 text-zinc-500" />
                          {app.city ? `${app.city}${app.pincode ? ` (${app.pincode})` : ""}` : "Local"}
                        </span>
                        <span className="bg-purple-50 text-purple-700 border border-purple-100 px-2 py-0.5 rounded text-[11px] font-medium">
                          {app.businessType || "Nursery"}
                        </span>
                      </div>

                      {/* Specialties Pill Badges */}
                      {specialties.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {specialties.map((spec: string) => (
                            <span
                              key={spec}
                              className="text-[10px] bg-zinc-50 text-zinc-600 px-2 py-0.5 rounded border border-zinc-200/70"
                            >
                              {spec}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Quick Contact & KYC Buttons Row */}
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <a
                          href={`https://wa.me/${cleanPhone}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 text-xs font-medium text-emerald-700 hover:bg-emerald-100 active:scale-[0.98]"
                        >
                          <MessageCircle className="size-3.5 text-emerald-600" />
                          WhatsApp
                        </a>
                        <a
                          href={`tel:${app.phone}`}
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-800 hover:bg-zinc-50 active:scale-[0.98]"
                        >
                          <Phone className="size-3.5 text-zinc-500" />
                          Call {app.phone}
                        </a>
                      </div>

                      {(app.photos as any)?.kyc && (
                        <Button
                          variant="outline"
                          className="w-full h-9 text-xs border-zinc-200 text-zinc-800 hover:bg-zinc-50"
                          disabled={kycLoadingId === app.id}
                          onClick={() => handleViewKyc(app.id, app.businessName)}
                        >
                          {kycLoadingId === app.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <>
                              <ShieldCheck className="size-3.5 mr-1.5 text-emerald-600" /> View Confidential KYC
                            </>
                          )}
                        </Button>
                      )}

                      {/* Application Decision Actions */}
                      {app.status === "pending" || app.status === "reviewed" ? (
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100">
                          <Button
                            className="h-10 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-xs active:scale-[0.98]"
                            disabled={isBusy}
                            onClick={() => handleApprove(app.id, app.businessName)}
                          >
                            {isBusy ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <>
                                <UserPlus className="size-3.5 mr-1.5" /> Approve & Onboard
                              </>
                            )}
                          </Button>
                          <Button
                            variant="outline"
                            className="h-10 text-xs text-rose-600 hover:bg-rose-50 border-rose-200 active:scale-[0.98]"
                            disabled={isBusy}
                            onClick={() => handleOpenReject(app.id, app.businessName)}
                          >
                            Reject
                          </Button>
                        </div>
                      ) : app.status === "approved" && !app.hasSellerProfile ? (
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100">
                          <Button
                            className="h-10 text-xs bg-amber-600 hover:bg-amber-700 text-white font-medium shadow-xs active:scale-[0.98]"
                            disabled={isBusy}
                            onClick={() => handleApprove(app.id, app.businessName)}
                          >
                            {isBusy ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <>
                                <UserPlus className="size-3.5 mr-1.5" /> Complete
                              </>
                            )}
                          </Button>
                          <Button
                            variant="outline"
                            className="h-10 text-xs text-rose-600 hover:bg-rose-50 border-rose-200 active:scale-[0.98]"
                            disabled={isBusy}
                            onClick={() => handleOpenReject(app.id, app.businessName)}
                          >
                            Reject
                          </Button>
                        </div>
                      ) : app.status === "rejected" ? (
                        <div className="pt-2 border-t border-zinc-100 space-y-2">
                          {app.rejectionReason && (
                            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-2.5 py-2">
                              <strong>Reason:</strong> {app.rejectionReason}
                            </p>
                          )}
                          <Button
                            variant="outline"
                            className="w-full h-9 text-xs text-zinc-700 border-zinc-200"
                            disabled={isBusy}
                            onClick={() => handleReopen(app.id)}
                          >
                            Move back to Pending
                          </Button>
                        </div>
                      ) : (
                        <div className="pt-2 border-t border-zinc-100 text-center">
                          <span className="text-xs text-zinc-400 italic">Onboarded</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 sm:p-6 shadow-2xl border border-zinc-200 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div className="flex items-center gap-2">
                <XCircle className="size-5 text-rose-600" />
                <h3 className="font-semibold text-zinc-950">Reject Application</h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
              >
                <X className="size-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-600">
              Provide a reason for rejecting <strong>{rejectModal.businessName}</strong>. This will be saved and emailed to the applicant, and the application will move to the Rejected tab.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                "Incomplete or invalid Aadhaar KYC",
                "Outside current service area",
                "Duplicate / test application",
                "Insufficient plant stock details",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectReason(preset)}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] text-zinc-700 hover:bg-zinc-100"
                >
                  {preset}
                </button>
              ))}
            </div>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
              placeholder="Enter rejection reason..."
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-rose-400 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRejectModal(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                className="bg-rose-600 hover:bg-rose-700 text-white"
                disabled={processingId === rejectModal.id || !rejectReason.trim()}
                onClick={handleConfirmReject}
              >
                {processingId === rejectModal.id ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  "Confirm Reject"
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {onboardCreds && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 sm:p-6 shadow-2xl border border-zinc-200 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="font-semibold text-zinc-950">Seller Portal Credentials — {onboardCreds.name}</h3>
              <button type="button" onClick={() => setOnboardCreds(null)} className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900">
                <X className="size-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-600">
              An approval email with these details has been sent to the seller. You can also copy and share them on WhatsApp:
            </p>
            <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-3.5 text-xs space-y-2">
              <div><span className="text-zinc-500">Seller ID:</span> <span className="font-mono font-bold text-zinc-950">{onboardCreds.sellerCode}</span></div>
              <div><span className="text-zinc-500">Portal URL:</span> <span className="font-mono break-all text-zinc-900">{onboardCreds.portalUrl}</span></div>
              <div><span className="text-zinc-500">Login Email:</span> <span className="font-mono text-zinc-900">{onboardCreds.loginEmail}</span></div>
              <div>
                <span className="text-zinc-500">Temporary Password:</span>{" "}
                <span className="font-mono font-semibold text-zinc-950">{onboardCreds.tempPassword || "(Existing user password)"}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const text = `Welcome ${onboardCreds.name}!\nSeller ID: ${onboardCreds.sellerCode}\nPortal: ${onboardCreds.portalUrl}\nEmail: ${onboardCreds.loginEmail}${onboardCreds.tempPassword ? `\nPassword: ${onboardCreds.tempPassword}` : ""}`;
                  navigator.clipboard.writeText(text);
                  toast.success("Credentials copied to clipboard!");
                }}
              >
                Copy Details
              </Button>
              <Button type="button" onClick={() => setOnboardCreds(null)}>Done</Button>
            </div>
          </div>
        </div>
      )}

      {kycModal?.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-white p-5 sm:p-6 shadow-2xl border border-zinc-200 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-5 text-emerald-600" />
                <h3 className="font-semibold text-zinc-950">Confidential KYC — {kycModal.businessName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setKycModal(null)}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
              Sensitive PII: Decrypted for authenticated Store Admin verification only. Do not screenshot or share externally.
            </div>
            <div className="space-y-2 text-sm">
              <div>
                <span className="text-zinc-500">Aadhaar Number: </span>
                <span className="font-mono font-semibold text-zinc-950">
                  {kycModal.aadhaarNumber ? kycModal.aadhaarNumber.replace(/(\d{4})(\d{4})(\d{4})/, "$1-$2-$3") : "Not provided"}
                </span>
              </div>
              {kycModal.termsAcceptedAt && (
                <div className="text-xs text-zinc-500">
                  T&amp;C Accepted: {new Date(kycModal.termsAcceptedAt).toLocaleString()}
                </div>
              )}
              {kycModal.aadhaarDocUrl && (
                <div className="pt-2">
                  <img
                    src={kycModal.aadhaarDocUrl}
                    alt="Encrypted KYC Document"
                    className="max-h-72 w-full rounded-lg border border-zinc-200 object-contain bg-zinc-50"
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end pt-2">
              <Button type="button" onClick={() => setKycModal(null)}>
                Close Secure Viewer
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
