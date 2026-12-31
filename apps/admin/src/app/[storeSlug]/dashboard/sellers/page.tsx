"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import {
  Building2,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Loader2,
  Pencil,
  Trash2,
  ShieldCheck,
  Package,
  Percent,
  Mail,
  Phone,
  MapPin,
  Sparkles,
  Key,
  Copy,
  Check,
  Share2,
  MessageCircle,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  getSellersAction,
  createSellerAction,
  updateSellerAction,
  deleteSellerAction,
  type CreateSellerInput,
} from "./actions";

export default function SellersPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = use(params);
  const [sellers, setSellers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Access Info Dialog state
  const [accessSeller, setAccessSeller] = useState<any | null>(null);

  // Post-Creation Credentials Modal
  const [newCredentials, setNewCredentials] = useState<{
    name: string;
    url: string;
    email: string;
    password?: string;
  } | null>(null);

  // Create form state
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [tagline, setTagline] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [commissionRate, setCommissionRate] = useState("0");
  const [isVerified, setIsVerified] = useState(true);
  const [createLogin, setCreateLogin] = useState(true);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Edit modal
  const [editingSeller, setEditingSeller] = useState<any | null>(null);
  const [editStatus, setEditStatus] = useState<any>("approved");
  const [editCommission, setEditCommission] = useState("0");
  const [editVerified, setEditVerified] = useState(true);

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const loadSellers = async () => {
    setIsLoading(true);
    const res = await getSellersAction(storeSlug);
    if (res.success && res.data) {
      setSellers(res.data);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadSellers();
  }, [storeSlug]);

  const handleNameChange = (val: string) => {
    setName(val);
    const autoSlug = val
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-");
    setSlug(autoSlug);
  };

  const getSellerPortalUrl = (seller?: any) => {
    const sellerEmail = seller?.user?.email || seller?.email;
    if (sellerEmail) {
      return `${origin}/${storeSlug}/login?email=${encodeURIComponent(sellerEmail)}`;
    }
    return `${origin}/${storeSlug}/login`;
  };

  const handleCopyLink = (seller: any) => {
    const portalUrl = getSellerPortalUrl(seller);
    navigator.clipboard.writeText(portalUrl);
    setCopiedId(seller.id);
    toast.success(`Copied Partner Dashboard link for "${seller.name}"!`);
    setTimeout(() => {
      setCopiedId(null);
    }, 2500);
  };

  const handleShareWhatsApp = (seller: any) => {
    const portalUrl = getSellerPortalUrl(seller);
    const sellerEmail = seller.user?.email || seller.email || "";
    const text = `Hello ${seller.name}, here is your Partner Dashboard access link for our store: ${portalUrl}${
      sellerEmail ? `\nYour Login Email: ${sellerEmail}` : ""
    }\nPlease log in to upload products and fulfill customer orders.`;
    window.open(`https://wa.me/${seller.phone ? seller.phone.replace(/[^0-9]/g, '') : ''}?text=${encodeURIComponent(text)}`, "_blank");
  };

  const handleCreateSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    const res = await createSellerAction(storeSlug, {
      name,
      slug,
      tagline,
      specialty,
      city,
      phone,
      email: email || loginEmail,
      commissionRate,
      isVerified,
      createLogin,
      loginEmail,
      loginPassword,
    });

    if (res.success) {
      toast.success("Seller partner registered successfully!");
      setIsCreateOpen(false);

      if (createLogin && loginEmail) {
        setNewCredentials({
          name,
          url: getSellerPortalUrl(),
          email: loginEmail,
          password: loginPassword,
        });
      }

      setName("");
      setSlug("");
      setTagline("");
      setSpecialty("");
      setCity("");
      setPhone("");
      setEmail("");
      setLoginEmail("");
      setLoginPassword("");
      await loadSellers();
    } else {
      toast.error(res.error || "Failed to create seller.");
    }
    setIsSubmitting(false);
  };

  const handleUpdateSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSeller) return;

    setIsSubmitting(true);
    const res = await updateSellerAction(storeSlug, editingSeller.id, {
      commissionRate: editCommission,
      status: editStatus,
      isVerified: editVerified,
    });

    if (res.success) {
      toast.success("Seller updated successfully!");
      setEditingSeller(null);
      await loadSellers();
    } else {
      toast.error("Failed to update seller.");
    }
    setIsSubmitting(false);
  };

  const handleDeleteSeller = async (id: string, sellerName: string) => {
    if (!confirm(`Are you sure you want to remove seller "${sellerName}"?`)) return;
    const res = await deleteSellerAction(storeSlug, id);
    if (res.success) {
      toast.success("Seller removed.");
      await loadSellers();
    } else {
      toast.error("Failed to delete seller.");
    }
  };

  const filtered = sellers.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.slug.toLowerCase().includes(search.toLowerCase()) ||
      (s.city && s.city.toLowerCase().includes(search.toLowerCase())) ||
      (s.specialty && s.specialty.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="w-full space-y-6">
      {/* Top Header - Full Width */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950">
              Sellers &amp; Partner Vendors
            </h1>
            <Badge className="bg-purple-50 text-purple-700 border border-purple-200 text-xs font-semibold">
              Marketplace
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1">
            Manage authorized sellers and vendors, share portal links, configure commissions, and oversee listings.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-2.5 shrink-0">
          <Link href={`/${storeSlug}/dashboard/sellers/applications`} className="w-full sm:w-auto">
            <Button
              variant="outline"
              className="w-full sm:w-auto border-zinc-200 text-zinc-700 hover:bg-zinc-100 text-xs h-10 sm:h-9 whitespace-nowrap active:scale-[0.98] transition-all"
            >
              Inbound Applications
            </Button>
          </Link>

          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button className="w-full sm:w-auto gap-2 bg-zinc-950 hover:bg-zinc-800 text-white text-xs h-10 sm:h-9 whitespace-nowrap shadow-sm active:scale-[0.98] transition-all">
                <Plus className="size-4" />
                Add Seller
              </Button>
            </DialogTrigger>
            <DialogContent className="w-[95vw] sm:max-w-[620px] p-0 bg-white border-zinc-200 shadow-2xl rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <form onSubmit={handleCreateSeller} className="flex flex-col h-full overflow-hidden">
                <DialogHeader className="px-5 sm:px-6 py-4 border-b border-zinc-100 bg-white shrink-0">
                  <DialogTitle className="text-base sm:text-lg font-semibold text-zinc-950 flex items-center gap-2">
                    <Building2 className="size-5 text-purple-600" />
                    Register New Partner Seller
                  </DialogTitle>
                  <DialogDescription className="text-xs text-zinc-500">
                    Add a partner nursery or grower. Items listed by this vendor will appear on your storefront.
                  </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-5">
                  <div className="space-y-3.5">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">1. Seller Identity</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1.5">
                        <Label className="text-xs text-zinc-700">Nursery / Business Name</Label>
                        <Input
                          placeholder="e.g. Eden Green Nursery"
                          value={name}
                          onChange={(e) => handleNameChange(e.target.value)}
                          className="text-xs bg-zinc-50/50 h-10 sm:h-9"
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs text-zinc-700">URL Slug / Handle</Label>
                        <Input
                          placeholder="eden-green-nursery"
                          value={slug}
                          onChange={(e) => setSlug(e.target.value)}
                          className="text-xs font-mono bg-zinc-50/50 h-10 sm:h-9"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1.5">
                        <Label className="text-xs text-zinc-700">Botanical Specialty / Category</Label>
                        <Input
                          placeholder="e.g. Rare Aroids & Monsteras"
                          value={specialty}
                          onChange={(e) => setSpecialty(e.target.value)}
                          className="text-xs bg-zinc-50/50 h-10 sm:h-9"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs text-zinc-700">City / Growing Location</Label>
                        <Input
                          placeholder="e.g. South Kolkata"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="text-xs bg-zinc-50/50 h-10 sm:h-9"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3.5 pt-2 border-t border-zinc-100">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">2. Commercial Terms</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1.5">
                        <Label className="text-xs text-zinc-700">Platform Commission Rate (%)</Label>
                        <Input
                          type="number"
                          step="0.1"
                          placeholder="10.0"
                          value={commissionRate}
                          onChange={(e) => setCommissionRate(e.target.value)}
                          className="text-xs font-mono bg-zinc-50/50 h-10 sm:h-9"
                        />
                        <p className="text-[10px] text-zinc-400">Percentage retained by store owner on each sale</p>
                      </div>

                      <div className="flex items-center justify-between p-3 rounded-xl border border-zinc-200/80 bg-zinc-50/50">
                        <div>
                          <p className="text-xs font-semibold text-zinc-900">Verified Partner Badge</p>
                          <p className="text-[10px] text-zinc-500">Display verified leaf badge on product cards</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={isVerified}
                          onChange={(e) => setIsVerified(e.target.checked)}
                          className="rounded text-zinc-900 size-4.5 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3.5 pt-2 border-t border-zinc-100">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">3. Partner Dashboard Login</h4>
                        <p className="text-[11px] text-zinc-500">Provide vendor access to upload catalog and fulfill orders</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={createLogin}
                        onChange={(e) => setCreateLogin(e.target.checked)}
                        className="rounded text-zinc-900 size-4.5 cursor-pointer"
                      />
                    </div>

                    {createLogin && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-3.5 bg-purple-50/60 rounded-xl border border-purple-100">
                        <div className="space-y-1.5">
                          <Label className="text-xs text-zinc-800">Login Email Address</Label>
                          <Input
                            type="email"
                            placeholder="grower@nursery.com"
                            value={loginEmail}
                            onChange={(e) => setLoginEmail(e.target.value)}
                            className="text-xs bg-white h-10 sm:h-9"
                            required={createLogin}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs text-zinc-800">Temporary Password</Label>
                          <Input
                            type="text"
                            placeholder="SecurePass123"
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            className="text-xs font-mono bg-white h-10 sm:h-9"
                            required={createLogin}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <DialogFooter className="px-5 sm:px-6 py-3 border-t border-zinc-100 bg-zinc-50/50 shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setIsCreateOpen(false)}
                    className="text-xs h-10 sm:h-9"
                    disabled={isSubmitting}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold px-5 h-10 sm:h-9"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="size-3.5 mr-2 animate-spin" /> Provisioning...
                      </>
                    ) : (
                      "Register Seller"
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Overview Metric Cards - Full Width Responsive Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
        <Card className="shadow-xs border-zinc-200/80 bg-white hover:border-zinc-300 transition-all">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Active Sellers
            </CardTitle>
            <Building2 className="size-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
              {isLoading ? "-" : sellers.filter((s) => s.status === "approved").length}
            </div>
            <p className="text-xs text-zinc-500 mt-1">Verified partner growers</p>
          </CardContent>
        </Card>

        <Card className="shadow-xs border-zinc-200/80 bg-white hover:border-zinc-300 transition-all">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Listed Products
            </CardTitle>
            <Package className="size-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
              {isLoading
                ? "-"
                : sellers.reduce((acc, s) => acc + (s.productCount || 0), 0)}
            </div>
            <p className="text-xs text-zinc-500 mt-1">Attributed to sellers</p>
          </CardContent>
        </Card>

        <Card className="shadow-xs border-zinc-200/80 bg-white hover:border-zinc-300 transition-all">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Avg Commission
            </CardTitle>
            <Percent className="size-4 text-zinc-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
              {isLoading || sellers.length === 0
                ? "0%"
                : `${(
                    sellers.reduce((acc, s) => acc + parseFloat(s.commissionRate || 0), 0) /
                    sellers.length
                  ).toFixed(1)}%`}
            </div>
            <p className="text-xs text-zinc-500 mt-1">Store platform retention</p>
          </CardContent>
        </Card>
      </div>

      {/* Sellers Directory Card - Full Width */}
      <Card className="shadow-xs border-zinc-200/80 bg-white overflow-hidden">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 pb-4 border-b border-zinc-100">
          <div>
            <CardTitle className="text-base sm:text-lg font-semibold text-zinc-950 flex items-center gap-2">
              Seller Directory
              <span className="text-xs font-normal text-zinc-400">({sellers.length} total)</span>
            </CardTitle>
            <p className="text-xs text-zinc-500 mt-0.5">
              Click &quot;Copy Portal Link&quot; to copy the direct dashboard login URL for any seller partner.
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-2.5 size-4 text-zinc-400" />
            <Input
              placeholder="Search by nursery, city, specialty..."
              className="pl-9 text-xs bg-white border-zinc-200 h-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="h-40 flex flex-col items-center justify-center text-center p-6">
              <Loader2 className="size-6 animate-spin text-zinc-400 mb-2" />
              <p className="text-xs text-zinc-500">Loading marketplace sellers...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="h-40 flex flex-col items-center justify-center text-center p-6 text-zinc-500 text-xs">
              No partner sellers found. Click &quot;Add Seller / Nursery&quot; to register your first partner.
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE VIEW (Visible on tablet & desktop) */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader className="bg-zinc-50/60">
                    <TableRow className="border-b border-zinc-100">
                      <TableHead className="pl-6">Seller / Nursery</TableHead>
                      <TableHead>Location & Specialty</TableHead>
                      <TableHead>Catalog</TableHead>
                      <TableHead>Commission</TableHead>
                      <TableHead>Partner Portal</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right pr-6">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-zinc-100">
                    {filtered.map((seller) => {
                      const isCopied = copiedId === seller.id;
                      return (
                        <TableRow key={seller.id} className="hover:bg-zinc-50/80 transition-colors">
                          <TableCell className="pl-6 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="size-9 rounded-xl bg-purple-50 border border-purple-200/80 flex items-center justify-center font-bold text-xs text-purple-700 shrink-0 shadow-2xs">
                                {seller.name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <p className="font-semibold text-zinc-900 text-sm">{seller.name}</p>
                                  {seller.isVerified && (
                                    <span title="Verified Partner">
                                      <ShieldCheck className="size-3.5 text-emerald-600" />
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] font-mono text-zinc-400">
                                  /{seller.slug}
                                  {(seller.bankDetails as any)?.sellerCode && (
                                    <span className="ml-2 text-emerald-700 font-semibold">
                                      • {(seller.bankDetails as any).sellerCode}
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="py-3.5">
                            <p className="text-xs font-medium text-zinc-800">
                              {seller.city || "Local Nursery"}
                            </p>
                            <p className="text-[11px] text-zinc-500 truncate max-w-[200px]">
                              {seller.specialty || seller.tagline || "General Plants"}
                            </p>
                          </TableCell>

                          <TableCell className="py-3.5">
                            <Badge variant="secondary" className="text-[11px] font-mono bg-zinc-100 text-zinc-700 border-zinc-200/70">
                              {seller.productCount} plants
                            </Badge>
                          </TableCell>

                          <TableCell className="py-3.5">
                            <span className="font-mono text-xs font-semibold text-zinc-800">
                              {parseFloat(seller.commissionRate || 0).toFixed(1)}%
                            </span>
                          </TableCell>

                          <TableCell className="py-3.5">
                            <div className="flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleCopyLink(seller)}
                                className={`h-7.5 px-2.5 text-xs font-medium gap-1.5 transition-all shadow-2xs ${
                                  isCopied
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                    : "border-zinc-200 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
                                }`}
                                title="Click to copy Partner Dashboard Login Link"
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="size-3.5 text-emerald-600" />
                                    <span>Copied!</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="size-3 text-zinc-500" />
                                    <span>Copy Portal Link</span>
                                  </>
                                )}
                              </Button>

                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => setAccessSeller(seller)}
                                className="size-7.5 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg"
                                title="View access details & WhatsApp share"
                              >
                                <Share2 className="size-3.5" />
                              </Button>
                            </div>
                          </TableCell>

                          <TableCell className="py-3.5">
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-medium uppercase tracking-wider ${
                                seller.status === "approved"
                                  ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                                  : seller.status === "suspended"
                                  ? "text-rose-700 bg-rose-50 border-rose-200"
                                  : "text-amber-700 bg-amber-50 border-amber-200"
                              }`}
                            >
                              {seller.status}
                            </Badge>
                          </TableCell>

                          <TableCell className="text-right pr-6 py-3.5 space-x-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100"
                              onClick={() => {
                                setEditingSeller(seller);
                                setEditStatus(seller.status);
                                setEditCommission(seller.commissionRate || "0");
                                setEditVerified(Boolean(seller.isVerified));
                              }}
                              title="Edit Seller"
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 text-zinc-400 hover:text-rose-600 hover:bg-rose-50"
                              onClick={() => handleDeleteSeller(seller.id, seller.name)}
                              title="Delete Seller"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* MOBILE CARDS VIEW (Clean, app-like native cards on smartphones) */}
              <div className="md:hidden divide-y divide-zinc-100">
                {filtered.map((seller) => {
                  const isCopied = copiedId === seller.id;
                  const sellerEmail = seller.user?.email || seller.email || "";

                  return (
                    <div key={seller.id} className="p-4 space-y-3.5 bg-white">
                      {/* Top Row: Avatar + Name + Badges */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="size-11 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center font-bold text-sm text-purple-700 shrink-0">
                            {seller.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="font-semibold text-zinc-950 text-sm leading-tight truncate">
                                {seller.name}
                              </h3>
                              {seller.isVerified && (
                                <ShieldCheck className="size-3.5 text-emerald-600 shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] font-mono text-zinc-400 truncate">
                              /{seller.slug}
                            </p>
                          </div>
                        </div>

                        <Badge
                          variant="outline"
                          className={`text-[10px] font-medium uppercase tracking-wider shrink-0 ${
                            seller.status === "approved"
                              ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                              : seller.status === "suspended"
                              ? "text-rose-700 bg-rose-50 border-rose-200"
                              : "text-amber-700 bg-amber-50 border-amber-200"
                          }`}
                        >
                          {seller.status}
                        </Badge>
                      </div>

                      {/* Location & Specialty */}
                      <div className="flex items-center gap-2 text-xs text-zinc-600 flex-wrap">
                        <span className="inline-flex items-center gap-1 bg-zinc-100 text-zinc-800 px-2.5 py-1 rounded-md text-[11px]">
                          <MapPin className="size-3 text-zinc-500" />
                          {seller.city || "Local Nursery"}
                        </span>
                        <span className="text-[11px] text-zinc-500 truncate">
                          {seller.specialty || seller.tagline || "Botanical Specialist"}
                        </span>
                      </div>

                      {/* Metrics Pill Row */}
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-zinc-50 rounded-lg p-2 border border-zinc-100">
                          <span className="text-[10px] text-zinc-400 uppercase tracking-wider font-semibold block">
                            Catalog
                          </span>
                          <span className="font-mono font-semibold text-zinc-900 text-xs">
                            {seller.productCount} plants
                          </span>
                        </div>
                        <div className="bg-zinc-50 rounded-lg p-2 border border-zinc-100">
                          <span className="text-[10px] text-zinc-400 uppercase tracking-wider font-semibold block">
                            Commission
                          </span>
                          <span className="font-mono font-semibold text-zinc-900 text-xs">
                            {parseFloat(seller.commissionRate || 0).toFixed(1)}%
                          </span>
                        </div>
                      </div>

                      {/* Login Email if Available */}
                      {sellerEmail && (
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 bg-purple-50/50 px-2.5 py-1.5 rounded-lg border border-purple-100">
                          <Mail className="size-3 text-purple-600 shrink-0" />
                          <span className="truncate">Login: {sellerEmail}</span>
                        </div>
                      )}

                      {/* Primary Touch Actions: Copy Link & WhatsApp Share */}
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <Button
                          variant="outline"
                          onClick={() => handleCopyLink(seller)}
                          className={`h-10 text-xs font-medium gap-1.5 border-zinc-200 active:scale-[0.98] ${
                            isCopied ? "bg-emerald-50 text-emerald-700 border-emerald-300" : "text-zinc-800 bg-white"
                          }`}
                        >
                          {isCopied ? (
                            <>
                              <Check className="size-3.5 text-emerald-600" /> Copied!
                            </>
                          ) : (
                            <>
                              <Copy className="size-3.5 text-zinc-500" /> Copy Portal Link
                            </>
                          )}
                        </Button>

                        <Button
                          variant="outline"
                          onClick={() => handleShareWhatsApp(seller)}
                          className="h-10 text-xs font-medium gap-1.5 text-emerald-700 bg-emerald-50/70 border-emerald-200 hover:bg-emerald-100 active:scale-[0.98]"
                        >
                          <MessageCircle className="size-3.5 text-emerald-600" />
                          WhatsApp Link
                        </Button>
                      </div>

                      {/* Secondary Action Row: Edit & Delete */}
                      <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-xs text-zinc-600 hover:text-zinc-950"
                          onClick={() => {
                            setEditingSeller(seller);
                            setEditStatus(seller.status);
                            setEditCommission(seller.commissionRate || "0");
                            setEditVerified(Boolean(seller.isVerified));
                          }}
                        >
                          <Pencil className="size-3 mr-1.5" /> Edit Settings
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          onClick={() => handleDeleteSeller(seller.id, seller.name)}
                        >
                          <Trash2 className="size-3 mr-1.5" /> Delete
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Share / Access Info Dialog */}
      <Dialog open={!!accessSeller} onOpenChange={(open) => !open && setAccessSeller(null)}>
        <DialogContent className="w-[95vw] sm:max-w-[460px] p-0 bg-white border-zinc-200 shadow-2xl rounded-2xl overflow-hidden">
          <DialogHeader className="px-5 sm:px-6 py-4 border-b border-zinc-100 bg-white">
            <DialogTitle className="text-base font-semibold text-zinc-950 flex items-center gap-2">
              <Key className="size-4.5 text-purple-600" />
              Partner Access: {accessSeller?.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-zinc-500">
              Share these login details with your vendor partner so they can access their dedicated dashboard.
            </DialogDescription>
          </DialogHeader>

          <div className="p-5 sm:p-6 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-600 font-semibold uppercase tracking-wider text-[10px]">
                Partner Portal URL
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={getSellerPortalUrl(accessSeller)}
                  className="text-xs font-mono bg-zinc-50 h-9"
                />
                <Button
                  size="sm"
                  onClick={() => {
                    navigator.clipboard.writeText(getSellerPortalUrl(accessSeller));
                    toast.success("Portal link copied to clipboard!");
                  }}
                  className="h-9 px-3 text-xs bg-zinc-950 hover:bg-zinc-800 text-white shrink-0"
                >
                  <Copy className="size-3.5 mr-1.5" /> Copy
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-600 font-semibold uppercase tracking-wider text-[10px]">
                Assigned Login Email
              </Label>
              <Input
                readOnly
                value={accessSeller?.user?.email || accessSeller?.email || "No email assigned"}
                className="text-xs bg-zinc-50 h-9"
              />
            </div>

            <div className="p-3 bg-purple-50/70 rounded-xl border border-purple-100 text-xs text-purple-900 space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <Info className="size-3.5 text-purple-700" /> Vendor Experience
              </p>
              <p className="text-[11px] text-purple-800/90 leading-relaxed">
                When this vendor logs in at the portal URL with their credentials, Vanij automatically directs them to their isolated Seller Dashboard where they can only see their products, inventory, and order fulfillments.
              </p>
            </div>
          </div>

          <DialogFooter className="px-5 sm:px-6 py-3 border-t border-zinc-100 bg-zinc-50/60 flex flex-col sm:flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleShareWhatsApp(accessSeller)}
              className="w-full sm:w-auto text-xs h-9 text-emerald-700 bg-white border-emerald-200 hover:bg-emerald-50"
            >
              <MessageCircle className="size-3.5 mr-1.5 text-emerald-600" /> Share on WhatsApp
            </Button>
            <Button
              type="button"
              onClick={() => setAccessSeller(null)}
              className="w-full sm:w-auto text-xs h-9 bg-zinc-950 text-white hover:bg-zinc-800"
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Post-Creation Credentials Modal */}
      <Dialog open={!!newCredentials} onOpenChange={(open) => !open && setNewCredentials(null)}>
        <DialogContent className="w-[95vw] sm:max-w-[480px] p-0 bg-white border-zinc-200 shadow-2xl rounded-2xl overflow-hidden">
          <DialogHeader className="px-5 sm:px-6 py-4 border-b border-zinc-100 bg-emerald-50/50">
            <DialogTitle className="text-base font-semibold text-zinc-950 flex items-center gap-2">
              <CheckCircle2 className="size-5 text-emerald-600" />
              Seller Registered Successfully!
            </DialogTitle>
            <DialogDescription className="text-xs text-zinc-600">
              Copy and send these partner dashboard credentials to {newCredentials?.name}:
            </DialogDescription>
          </DialogHeader>

          <div className="p-5 sm:p-6 space-y-3.5">
            <div className="space-y-1">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Portal Login Link</Label>
              <div className="flex items-center gap-2">
                <Input readOnly value={newCredentials?.url || ""} className="text-xs font-mono bg-zinc-50 h-9" />
                <Button
                  size="sm"
                  onClick={() => {
                    navigator.clipboard.writeText(newCredentials?.url || "");
                    toast.success("Portal link copied!");
                  }}
                  className="h-9 px-3 text-xs bg-zinc-950 text-white shrink-0"
                >
                  <Copy className="size-3.5" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Login Email</Label>
                <Input readOnly value={newCredentials?.email || ""} className="text-xs bg-zinc-50 h-9" />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Password</Label>
                <Input readOnly value={newCredentials?.password || ""} className="text-xs font-mono bg-zinc-50 h-9" />
              </div>
            </div>
          </div>

          <DialogFooter className="px-5 sm:px-6 py-3 border-t border-zinc-100 bg-zinc-50 flex gap-2">
            <Button
              type="button"
              className="w-full text-xs h-9 bg-zinc-950 text-white hover:bg-zinc-800"
              onClick={() => {
                const text = `Hello ${newCredentials?.name}, here is your Partner Dashboard access:\nURL: ${newCredentials?.url}\nEmail: ${newCredentials?.email}\nPassword: ${newCredentials?.password}`;
                navigator.clipboard.writeText(text);
                toast.success("All credentials and link copied to clipboard!");
                setNewCredentials(null);
              }}
            >
              <Copy className="size-3.5 mr-1.5" /> Copy All Credentials to Clipboard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Seller Dialog */}
      <Dialog open={!!editingSeller} onOpenChange={(open) => !open && setEditingSeller(null)}>
        <DialogContent className="w-[95vw] sm:max-w-[480px] p-0 bg-white border-zinc-200 shadow-2xl rounded-2xl overflow-hidden">
          <form onSubmit={handleUpdateSeller}>
            <DialogHeader className="px-5 sm:px-6 py-4 border-b border-zinc-100 bg-white">
              <DialogTitle className="text-base font-semibold text-zinc-950">
                Manage Seller: {editingSeller?.name}
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-500">
                Update account status, commission terms, or verification status.
              </DialogDescription>
            </DialogHeader>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-zinc-700">Account Status</Label>
                <Select value={editStatus} onValueChange={setEditStatus}>
                  <SelectTrigger className="bg-white border-zinc-200 text-xs h-10 sm:h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="approved">Approved & Active</SelectItem>
                    <SelectItem value="pending">Pending Review</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-zinc-700">Platform Commission (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={editCommission}
                  onChange={(e) => setEditCommission(e.target.value)}
                  className="text-xs font-mono bg-white h-10 sm:h-9"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <div>
                  <p className="text-xs font-semibold text-zinc-800">Verified Seller Badge</p>
                  <p className="text-[11px] text-zinc-500">Display verified leaf trust badge on storefront</p>
                </div>
                <input
                  type="checkbox"
                  checked={editVerified}
                  onChange={(e) => setEditVerified(e.target.checked)}
                  className="rounded text-zinc-900 size-4.5 cursor-pointer"
                />
              </div>
            </div>

            <DialogFooter className="px-5 sm:px-6 py-3 border-t border-zinc-100 bg-zinc-50/50">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditingSeller(null)}
                className="text-xs h-10 sm:h-9"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold h-10 sm:h-9 px-5"
                disabled={isSubmitting}
              >
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
