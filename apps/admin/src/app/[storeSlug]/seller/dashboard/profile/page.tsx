"use client";

import { useState, useEffect, use } from "react";
import {
  Building2,
  MapPin,
  Phone,
  CreditCard,
  Loader2,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { getSellerProfileAction, updateSellerProfileAction } from "./actions";

export default function SellerProfilePage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = use(params);
  const [profile, setProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form states
  const [tagline, setTagline] = useState("");
  const [bio, setBio] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [bankAccount, setBankAccount] = useState("");
  const [bankIfsc, setBankIfsc] = useState("");
  const [upiId, setUpiId] = useState("");

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      const res = await getSellerProfileAction(storeSlug);
      if (res.success && res.data) {
        setProfile(res.data);
        setTagline(res.data.tagline || "");
        setBio(res.data.bio || "");
        setSpecialty(res.data.specialty || "");
        setPhone(res.data.phone || "");
        setAddress(res.data.address || "");
        setCity(res.data.city || "");
        setState(res.data.state || "");
        setPincode(res.data.pincode || "");

        const bank = res.data.bankDetails as any;
        if (bank) {
          setBankAccount(bank.accountNumber || "");
          setBankIfsc(bank.ifsc || "");
          setUpiId(bank.upiId || "");
        }
      }
      setIsLoading(false);
    }
    load();
  }, [storeSlug]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const res = await updateSellerProfileAction(storeSlug, {
      tagline,
      bio,
      specialty,
      phone,
      address,
      city,
      state,
      pincode,
      bankAccount,
      bankIfsc,
      upiId,
    });

    if (res.success) {
      toast.success("Nursery profile updated successfully!");
    } else {
      toast.error(res.error || "Failed to update profile.");
    }
    setIsSaving(false);
  };

  if (isLoading) {
    return (
      <div className="h-64 flex flex-col items-center justify-center text-zinc-400">
        <Loader2 className="size-6 animate-spin mb-2" />
        <p className="text-xs">Loading profile...</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950">
            Nursery Profile & Payout Settings
          </h1>
          {profile?.isVerified && (
            <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs font-semibold gap-1">
              <ShieldCheck className="size-3 text-emerald-600" /> Verified
            </Badge>
          )}
        </div>
        <p className="text-sm text-zinc-500 mt-1">
          Customize your public grower bio, location details, and payout settlement accounts.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Public Storefront Profile */}
        <Card className="shadow-xs border-zinc-200/80 bg-white">
          <CardHeader className="pb-3 border-b border-zinc-100">
            <CardTitle className="text-sm font-semibold text-zinc-950 flex items-center gap-2">
              <Building2 className="size-4 text-purple-600" /> Storefront Profile & Story
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500">
              Information displayed to customers on your nursery's dedicated storefront and PDP trust box.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <Label className="text-xs text-zinc-700">Specialty / Plant Focus</Label>
                <Input
                  placeholder="e.g. Indoor Rare Aroids & Exotic Monsteras"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="text-xs bg-zinc-50/50"
                />
              </div>
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <Label className="text-xs text-zinc-700">Support / WhatsApp Mobile</Label>
                <Input
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="text-xs bg-zinc-50/50"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-700">Short Tagline</Label>
              <Input
                placeholder="e.g. Growing organic rare plants in Kolkata since 2018"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="text-xs bg-zinc-50/50"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-700">Founder's Story / Nursery Bio</Label>
              <textarea
                rows={4}
                placeholder="Share your passion for growing, soil techniques, and terrace garden background..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-md border border-zinc-200 bg-zinc-50/50 p-2.5 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-950"
              />
            </div>
          </CardContent>
        </Card>

        {/* Nursery Pickup Location */}
        <Card className="shadow-xs border-zinc-200/80 bg-white">
          <CardHeader className="pb-3 border-b border-zinc-100">
            <CardTitle className="text-sm font-semibold text-zinc-950 flex items-center gap-2">
              <MapPin className="size-4 text-emerald-600" /> Pickup & Logistics Address
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500">
              Where our partner couriers will arrive to collect fresh plants for delivery.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-700">Street Address / Rooftop Location</Label>
              <Input
                placeholder="Plot #, Terrace Floor, Road"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="text-xs bg-zinc-50/50"
              />
            </div>

            <div className="grid grid-cols-3 gap-3.5">
              <div className="space-y-1.5 col-span-3 sm:col-span-1">
                <Label className="text-xs text-zinc-700">City / Suburb</Label>
                <Input
                  placeholder="Kolkata"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="text-xs bg-zinc-50/50"
                />
              </div>
              <div className="space-y-1.5 col-span-3 sm:col-span-1">
                <Label className="text-xs text-zinc-700">State</Label>
                <Input
                  placeholder="West Bengal"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="text-xs bg-zinc-50/50"
                />
              </div>
              <div className="space-y-1.5 col-span-3 sm:col-span-1">
                <Label className="text-xs text-zinc-700">PIN Code</Label>
                <Input
                  placeholder="700019"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="text-xs font-mono bg-zinc-50/50"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Payout & Banking Settlements */}
        <Card className="shadow-xs border-zinc-200/80 bg-white">
          <CardHeader className="pb-3 border-b border-zinc-100">
            <CardTitle className="text-sm font-semibold text-zinc-950 flex items-center gap-2">
              <CreditCard className="size-4 text-blue-600" /> Payout & Settlement Information
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500">
              Where weekly platform sales disbursements will be credited.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <Label className="text-xs text-zinc-700">Bank Account Number</Label>
                <Input
                  placeholder="Account number"
                  value={bankAccount}
                  onChange={(e) => setBankAccount(e.target.value)}
                  className="text-xs font-mono bg-zinc-50/50"
                />
              </div>
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <Label className="text-xs text-zinc-700">IFSC Code</Label>
                <Input
                  placeholder="HDFC0001234"
                  value={bankIfsc}
                  onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
                  className="text-xs font-mono bg-zinc-50/50 uppercase"
                />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label className="text-xs text-zinc-700">UPI ID / VPA (Optional for Instant Payouts)</Label>
                <Input
                  placeholder="nursery@upi"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  className="text-xs font-mono bg-zinc-50/50"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button
            type="submit"
            className="w-full sm:w-auto bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold px-6 h-10 sm:h-9 active:scale-[0.98] transition-all"
            disabled={isSaving}
          >
            {isSaving ? (
              <>
                <Loader2 className="size-3.5 mr-2 animate-spin" /> Saving Changes...
              </>
            ) : (
              "Save Nursery Profile"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
