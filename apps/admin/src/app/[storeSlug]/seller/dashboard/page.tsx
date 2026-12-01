import { cookies } from "next/headers";
import Link from "next/link";
import { db } from "@/lib/db";
import { stores, users, sellers, products, orders, orderItems } from "@repo/db";
import { eq, and, desc } from "drizzle-orm";
import {
  Package,
  ShoppingCart,
  TrendingUp,
  Star,
  Plus,
  ShieldCheck,
  Building2,
  ArrowRight,
  Clock,
  CheckCircle2,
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

export default async function SellerOverviewPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;
  const cookieStore = await cookies();
  const userId = cookieStore.get("tenant_session")?.value;

  const store = await db.query.stores.findFirst({
    where: eq(stores.slug, storeSlug),
  });

  if (!store) return null;

  // Resolve seller
  let seller = await db.query.sellers.findFirst({
    where: and(eq(sellers.storeId, store.id), eq(sellers.userId, userId || "")),
  });

  if (!seller) {
    seller = await db.query.sellers.findFirst({
      where: eq(sellers.storeId, store.id),
    });
  }

  const sellerId = seller?.id || "";

  // Fetch seller's products
  const sellerProducts = sellerId
    ? await db.query.products.findMany({
        where: and(eq(products.storeId, store.id), eq(products.sellerId, sellerId)),
        orderBy: desc(products.createdAt),
      })
    : [];

  // Fetch seller's order items
  const sellerOrderItems = sellerId
    ? await db.query.orderItems.findMany({
        where: eq(orderItems.sellerId, sellerId),
        with: {
          order: true,
          product: true,
        },
        orderBy: desc(orderItems.id),
        limit: 10,
      })
    : [];

  const totalGross = sellerOrderItems.reduce(
    (acc, item) => acc + parseFloat(item.price || "0") * item.quantity,
    0
  );

  const commission = parseFloat(seller?.commissionRate || "0") / 100;
  const netEarnings = totalGross * (1 - commission);

  return (
    <div className="w-full space-y-5 sm:space-y-6">
      {/* Hero Welcome Card - Responsive Mobile & Desktop */}
      <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-zinc-950 rounded-2xl p-5 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1 sm:space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-purple-200 bg-purple-500/20 px-2.5 py-0.5 rounded-full border border-purple-400/30">
                <Building2 className="size-3" /> Vendor Workspace
              </span>
              {seller?.isVerified && (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-400/30">
                  <ShieldCheck className="size-3" /> Verified Grower
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-3xl font-bold tracking-tight">
              {seller?.name || "Partner Nursery"}
            </h1>
            <p className="text-xs sm:text-sm text-purple-200/90 max-w-xl">
              {seller?.tagline ||
                `Manage your botanical listings, customer orders, and fulfillment on ${store.name}.`}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Link href={`/${storeSlug}/seller/dashboard/products`} className="w-full sm:w-auto">
              <Button className="w-full sm:w-auto bg-white text-zinc-950 hover:bg-zinc-100 text-xs font-semibold h-10 sm:h-9 shadow-xs active:scale-95 transition-all">
                <Plus className="size-3.5 mr-1.5" /> Add Product
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Metrics Row - 2x2 Grid on Mobile, 4-col on Desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="shadow-xs border-zinc-200/80 bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5 sm:pb-2 space-y-0 p-3.5 sm:p-6 sm:pb-2">
            <CardTitle className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Active Listings
            </CardTitle>
            <Package className="size-3.5 sm:size-4 text-purple-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
            <div className="text-xl sm:text-3xl font-bold tracking-tight text-zinc-900">
              {sellerProducts.length}
            </div>
            <p className="text-[10px] sm:text-xs text-zinc-500 mt-0.5">Live on store</p>
          </CardContent>
        </Card>

        <Card className="shadow-xs border-zinc-200/80 bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5 sm:pb-2 space-y-0 p-3.5 sm:p-6 sm:pb-2">
            <CardTitle className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Fulfillments
            </CardTitle>
            <ShoppingCart className="size-3.5 sm:size-4 text-blue-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
            <div className="text-xl sm:text-3xl font-bold tracking-tight text-zinc-900">
              {sellerOrderItems.length}
            </div>
            <p className="text-[10px] sm:text-xs text-zinc-500 mt-0.5">Ordered items</p>
          </CardContent>
        </Card>

        <Card className="shadow-xs border-zinc-200/80 bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5 sm:pb-2 space-y-0 p-3.5 sm:p-6 sm:pb-2">
            <CardTitle className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Net Earnings
            </CardTitle>
            <TrendingUp className="size-3.5 sm:size-4 text-emerald-600" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
            <div className="text-xl sm:text-3xl font-bold tracking-tight text-zinc-900">
              ₹{netEarnings.toFixed(0)}
            </div>
            <p className="text-[10px] sm:text-xs text-zinc-500 mt-0.5 font-mono">
              After {seller?.commissionRate || "0"}% fee
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs border-zinc-200/80 bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5 sm:pb-2 space-y-0 p-3.5 sm:p-6 sm:pb-2">
            <CardTitle className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Nursery Rating
            </CardTitle>
            <Star className="size-3.5 sm:size-4 text-amber-500 fill-amber-500" />
          </CardHeader>
          <CardContent className="p-3.5 pt-0 sm:p-6 sm:pt-0">
            <div className="text-xl sm:text-3xl font-bold tracking-tight text-zinc-900">
              {seller?.rating || "5.0"} ★
            </div>
            <p className="text-[10px] sm:text-xs text-zinc-500 mt-0.5">Buyer rating</p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Orders Section */}
      <Card className="shadow-xs border-zinc-200/80 bg-white overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-zinc-100 p-4 sm:p-6 sm:pb-3">
          <div>
            <CardTitle className="text-sm sm:text-base font-semibold text-zinc-950">
              Recent Customer Orders
            </CardTitle>
            <p className="text-[11px] sm:text-xs text-zinc-500 mt-0.5">
              Shipments requiring harvesting, packaging, and dispatch.
            </p>
          </div>
          <Link
            href={`/${storeSlug}/seller/dashboard/orders`}
            className="text-xs font-semibold text-purple-700 hover:text-purple-900 flex items-center gap-1 shrink-0"
          >
            View All <ArrowRight className="size-3" />
          </Link>
        </CardHeader>

        <CardContent className="p-0">
          {sellerOrderItems.length === 0 ? (
            <div className="h-32 flex flex-col items-center justify-center text-center p-6 text-xs text-zinc-500">
              No customer orders yet for this vendor.
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader className="bg-zinc-50/60">
                    <TableRow className="border-b border-zinc-100">
                      <TableHead className="pl-6">Order ID</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Qty</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Fulfillment Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-zinc-100">
                    {sellerOrderItems.map((item) => (
                      <TableRow key={item.id} className="hover:bg-zinc-50/80 transition-colors">
                        <TableCell className="pl-6 font-mono text-xs font-semibold text-zinc-900">
                          {item.order?.orderNumber || "Pending"}
                        </TableCell>
                        <TableCell>
                          <p className="font-semibold text-zinc-900 text-xs">
                            {item.product?.name || "Product"}
                          </p>
                        </TableCell>
                        <TableCell className="text-xs font-mono">{item.quantity}</TableCell>
                        <TableCell className="text-xs font-mono font-semibold">
                          ₹{(parseFloat(item.price) * item.quantity).toFixed(2)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-medium uppercase tracking-wider ${
                              item.fulfillmentStatus === "delivered"
                                ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                                : item.fulfillmentStatus === "dispatched"
                                ? "text-blue-700 bg-blue-50 border-blue-200"
                                : "text-amber-700 bg-amber-50 border-amber-200"
                            }`}
                          >
                            {item.fulfillmentStatus}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* MOBILE CARDS */}
              <div className="md:hidden divide-y divide-zinc-100">
                {sellerOrderItems.map((item) => (
                  <div key={item.id} className="p-3.5 space-y-2 bg-white">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-xs text-zinc-900 bg-zinc-100 px-2 py-0.5 rounded">
                        {item.order?.orderNumber || "Pending"}
                      </span>
                      <span className="font-mono font-bold text-xs text-zinc-950">
                        ₹{(parseFloat(item.price) * item.quantity).toFixed(0)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-900 truncate">
                        {item.product?.name || "Product"}
                      </span>
                      <span className="font-mono text-zinc-500 text-[11px] shrink-0">
                        Qty: {item.quantity}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-zinc-400">
                        {item.order?.createdAt ? new Date(item.order.createdAt).toLocaleDateString() : ""}
                      </span>
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-medium uppercase tracking-wider ${
                          item.fulfillmentStatus === "delivered"
                            ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                            : item.fulfillmentStatus === "dispatched"
                            ? "text-blue-700 bg-blue-50 border-blue-200"
                            : "text-amber-700 bg-amber-50 border-amber-200"
                        }`}
                      >
                        {item.fulfillmentStatus}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
