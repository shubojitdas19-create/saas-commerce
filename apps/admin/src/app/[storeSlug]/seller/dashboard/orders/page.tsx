"use client";

import { useState, useEffect, use } from "react";
import {
  ShoppingCart,
  Search,
  Loader2,
  Truck,
  CheckCircle2,
  Clock,
  Package,
  MapPin,
  Phone,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  getSellerOrdersAction,
  updateFulfillmentStatusAction,
} from "./actions";

export default function SellerOrdersPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = use(params);
  const [items, setItems] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadOrders = async () => {
    setIsLoading(true);
    const res = await getSellerOrdersAction(storeSlug);
    if (res.success && res.data) {
      setItems(res.data);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadOrders();
  }, [storeSlug]);

  const handleStatusChange = async (orderItemId: string, status: any) => {
    setUpdatingId(orderItemId);
    const res = await updateFulfillmentStatusAction(storeSlug, orderItemId, status);
    if (res.success) {
      toast.success("Fulfillment stage updated!");
      await loadOrders();
    } else {
      toast.error(res.error || "Failed to update status.");
    }
    setUpdatingId(null);
  };

  const filtered = items.filter(
    (item) =>
      item.order?.orderNumber?.toLowerCase().includes(search.toLowerCase()) ||
      item.product?.name?.toLowerCase().includes(search.toLowerCase()) ||
      item.order?.customerName?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="w-full space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-zinc-950">
          Customer Orders & Fulfillment
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
          Prepare, package, and update fulfillment stages for items ordered from your nursery.
        </p>
      </div>

      <Card className="shadow-xs border-zinc-200/80 bg-white overflow-hidden">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 sm:pb-4 border-b border-zinc-100">
          <div>
            <CardTitle className="text-base font-semibold text-zinc-950 flex items-center gap-2">
              Ordered Shipments
              <span className="text-xs font-normal text-zinc-400">({items.length} items)</span>
            </CardTitle>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 size-4 text-zinc-400" />
            <Input
              placeholder="Search by order #, plant, customer..."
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
              <p className="text-xs text-zinc-500">Loading orders...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="h-40 flex flex-col items-center justify-center text-center p-6 text-zinc-500 text-xs">
              No customer orders yet for this vendor.
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE VIEW (Visible on tablet & desktop) */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader className="bg-zinc-50/60">
                    <TableRow className="border-b border-zinc-100">
                      <TableHead className="pl-6">Order Number</TableHead>
                      <TableHead>Plant / Item</TableHead>
                      <TableHead>Customer & Delivery</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Fulfillment Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-zinc-100">
                    {filtered.map((item) => {
                      const isBusy = updatingId === item.id;
                      const total = (parseFloat(item.price) * item.quantity).toFixed(2);

                      return (
                        <TableRow key={item.id} className="hover:bg-zinc-50/80 transition-colors">
                          <TableCell className="pl-6 py-3.5">
                            <p className="font-mono text-xs font-semibold text-zinc-900">
                              {item.order?.orderNumber || "Pending"}
                            </p>
                            <p className="text-[11px] text-zinc-400">
                              {item.order?.createdAt
                                ? new Date(item.order.createdAt).toLocaleDateString()
                                : ""}
                            </p>
                          </TableCell>

                          <TableCell className="py-3.5">
                            <p className="font-semibold text-zinc-900 text-xs sm:text-sm">
                              {item.product?.name || "Product Item"}
                            </p>
                            <p className="text-[11px] text-zinc-500 font-mono mt-0.5">
                              Qty: {item.quantity} × ₹{parseFloat(item.price).toFixed(0)}
                            </p>
                          </TableCell>

                          <TableCell className="py-3.5">
                            <p className="text-xs font-medium text-zinc-900">
                              {item.order?.customerName || "Customer"}
                            </p>
                            <p className="text-[11px] text-zinc-500 font-mono">
                              {item.order?.customerPhone || ""}
                            </p>
                            <p className="text-[11px] text-zinc-500 truncate max-w-[220px]">
                              {item.order?.shippingAddress || ""}
                            </p>
                          </TableCell>

                          <TableCell className="py-3.5">
                            <span className="font-mono text-xs font-semibold text-zinc-900">
                              ₹{total}
                            </span>
                          </TableCell>

                          <TableCell className="py-3.5">
                            <div className="flex items-center gap-2">
                              <Select
                                value={item.fulfillmentStatus || "pending"}
                                onValueChange={(val) => handleStatusChange(item.id, val)}
                                disabled={isBusy}
                              >
                                <SelectTrigger className="h-8.5 text-xs bg-white border-zinc-200 w-44">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="pending">⏳ Pending</SelectItem>
                                  <SelectItem value="processing">🌿 Harvested / Potted</SelectItem>
                                  <SelectItem value="dispatched">🚚 Out for Courier</SelectItem>
                                  <SelectItem value="delivered">✅ Delivered</SelectItem>
                                </SelectContent>
                              </Select>
                              {isBusy && <Loader2 className="size-3.5 animate-spin text-zinc-400" />}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* MOBILE ORDERS VIEW (Clean, app-like native cards on smartphones) */}
              <div className="md:hidden divide-y divide-zinc-100">
                {filtered.map((item) => {
                  const isBusy = updatingId === item.id;
                  const total = (parseFloat(item.price) * item.quantity).toFixed(2);

                  return (
                    <div key={item.id} className="p-4 space-y-3 bg-white">
                      {/* Top Row: Order # + Date + Earnings */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-xs text-zinc-950 bg-zinc-100 px-2 py-0.5 rounded">
                            {item.order?.orderNumber || "Pending"}
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            {item.order?.createdAt
                              ? new Date(item.order.createdAt).toLocaleDateString()
                              : ""}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-sm text-zinc-900">
                          ₹{total}
                        </span>
                      </div>

                      {/* Item Details */}
                      <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-100 space-y-1">
                        <p className="font-semibold text-zinc-900 text-xs sm:text-sm">
                          {item.product?.name || "Product Item"}
                        </p>
                        <p className="text-[11px] text-zinc-500 font-mono">
                          Quantity: {item.quantity} · Rate: ₹{parseFloat(item.price).toFixed(0)} each
                        </p>
                      </div>

                      {/* Customer Address Details */}
                      <div className="text-xs text-zinc-600 space-y-1">
                        <div className="flex items-center gap-1.5 font-medium text-zinc-900">
                          <User className="size-3 text-zinc-400" />
                          <span>{item.order?.customerName || "Customer"}</span>
                          {item.order?.customerPhone && (
                            <span className="text-zinc-400 font-mono text-[11px]">({item.order.customerPhone})</span>
                          )}
                        </div>
                        {item.order?.shippingAddress && (
                          <div className="flex items-start gap-1.5 text-[11px] text-zinc-500">
                            <MapPin className="size-3 text-zinc-400 shrink-0 mt-0.5" />
                            <span className="line-clamp-2">{item.order.shippingAddress}</span>
                          </div>
                        )}
                      </div>

                      {/* Mobile Fulfillment Action Bar */}
                      <div className="pt-1.5 border-t border-zinc-100 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 shrink-0">
                          Status:
                        </span>
                        <div className="flex-1 flex items-center gap-2 justify-end">
                          <Select
                            value={item.fulfillmentStatus || "pending"}
                            onValueChange={(val) => handleStatusChange(item.id, val)}
                            disabled={isBusy}
                          >
                            <SelectTrigger className="h-10 text-xs bg-white border-zinc-200 w-full sm:w-48 font-medium">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="pending">⏳ Pending</SelectItem>
                              <SelectItem value="processing">🌿 Harvested / Potted</SelectItem>
                              <SelectItem value="dispatched">🚚 Out for Courier</SelectItem>
                              <SelectItem value="delivered">✅ Delivered</SelectItem>
                            </SelectContent>
                          </Select>
                          {isBusy && <Loader2 className="size-4 animate-spin text-zinc-500 shrink-0" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
