"use client";

import { useState, useEffect, use } from "react";
import {
  Package,
  Plus,
  Search,
  Trash2,
  Loader2,
  Tag,
  DollarSign,
  Image as ImageIcon,
  Sparkles,
  Check,
  FolderPlus,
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
  getSellerProductsAction,
  createSellerProductAction,
  deleteSellerProductAction,
  createCategoryAction,
} from "./actions";

export default function SellerProductsPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = use(params);
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [basePrice, setBasePrice] = useState("");
  const [discountPrice, setDiscountPrice] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  // New Category inline creation state
  const [isAddingNewCat, setIsAddingNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [isCreatingCat, setIsCreatingCat] = useState(false);

  const loadProducts = async () => {
    setIsLoading(true);
    const res = await getSellerProductsAction(storeSlug);
    if (res.success && res.data) {
      setProducts(res.data);
      setCategories(res.categories || []);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadProducts();
  }, [storeSlug]);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    setIsCreatingCat(true);
    const res = await createCategoryAction(storeSlug, newCatName.trim());
    if (res.success && res.category) {
      toast.success(`Category "${res.category.name}" created!`);
      setCategories((prev) => [...prev, res.category]);
      setCategoryId(res.category.id);
      setNewCatName("");
      setIsAddingNewCat(false);
    } else {
      toast.error(res.error || "Failed to create category.");
    }
    setIsCreatingCat(false);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !basePrice.trim()) return;

    setIsSubmitting(true);
    const res = await createSellerProductAction(storeSlug, {
      name,
      categoryId: categoryId || undefined,
      basePrice,
      discountPrice,
      description,
      imageUrl,
    });

    if (res.success) {
      toast.success("Product listed successfully!");
      setIsCreateOpen(false);
      setName("");
      setCategoryId("");
      setBasePrice("");
      setDiscountPrice("");
      setDescription("");
      setImageUrl("");
      await loadProducts();
    } else {
      toast.error(res.error || "Failed to create product.");
    }
    setIsSubmitting(false);
  };

  const handleDelete = async (id: string, prodName: string) => {
    if (!confirm(`Delete product "${prodName}"?`)) return;
    const res = await deleteSellerProductAction(storeSlug, id);
    if (res.success) {
      toast.success("Product deleted.");
      await loadProducts();
    } else {
      toast.error("Failed to delete product.");
    }
  };

  const filtered = products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="w-full space-y-5 sm:space-y-6">
      {/* Top Header - Responsive */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-zinc-950">
            My Product Catalog
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
            Upload, price, and manage your inventory displayed on the collective storefront.
          </p>
        </div>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="w-full sm:w-auto gap-2 bg-zinc-950 hover:bg-zinc-800 text-white text-xs h-10 sm:h-9 shadow-sm active:scale-[0.98] transition-all">
              <Plus className="size-4" /> Add Product / Plant
            </Button>
          </DialogTrigger>
          <DialogContent className="w-[95vw] sm:max-w-[550px] p-0 bg-white border-zinc-200 shadow-2xl rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <form onSubmit={handleCreateProduct} className="flex flex-col h-full overflow-hidden">
              <DialogHeader className="px-5 sm:px-6 py-4 border-b border-zinc-100 bg-white shrink-0">
                <DialogTitle className="text-base sm:text-lg font-semibold text-zinc-950 flex items-center gap-2">
                  <Package className="size-4.5 text-purple-600" /> List New Product
                </DialogTitle>
                <DialogDescription className="text-xs text-zinc-500">
                  This product will be linked to your vendor profile and shown on the collective storefront.
                </DialogDescription>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs text-zinc-700">Product / Plant Title *</Label>
                  <Input
                    placeholder="e.g. Fiddle Leaf Fig (Bonsai Style)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="text-xs bg-zinc-50/50 h-10 sm:h-9"
                    required
                  />
                </div>

                {/* Category Selection & Master Category Integration */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-zinc-700">Store Category</Label>
                    <button
                      type="button"
                      onClick={() => setIsAddingNewCat(!isAddingNewCat)}
                      className="text-[11px] font-medium text-purple-700 hover:text-purple-900 inline-flex items-center gap-1"
                    >
                      <FolderPlus className="size-3" />
                      {isAddingNewCat ? "Choose existing" : "+ New category"}
                    </button>
                  </div>

                  {isAddingNewCat ? (
                    <div className="flex items-center gap-2 p-2.5 bg-purple-50/60 rounded-xl border border-purple-100">
                      <Input
                        placeholder="New category name (e.g. Rare Aroids)"
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        className="text-xs bg-white h-9"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleCreateCategory}
                        disabled={isCreatingCat || !newCatName.trim()}
                        className="h-9 px-3 text-xs bg-purple-600 hover:bg-purple-700 text-white shrink-0"
                      >
                        {isCreatingCat ? <Loader2 className="size-3.5 animate-spin" /> : "Save"}
                      </Button>
                    </div>
                  ) : (
                    <Select value={categoryId} onValueChange={setCategoryId}>
                      <SelectTrigger className="bg-zinc-50/50 border-zinc-200 text-xs h-10 sm:h-9">
                        <SelectValue placeholder="Select master store category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <p className="text-[10px] text-zinc-400">
                    Products map to the store&apos;s master category taxonomy so customers can easily filter.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-zinc-700">Base Price (INR ₹) *</Label>
                    <Input
                      type="number"
                      step="1"
                      placeholder="699"
                      value={basePrice}
                      onChange={(e) => setBasePrice(e.target.value)}
                      className="text-xs font-mono bg-zinc-50/50 h-10 sm:h-9"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs text-zinc-700">Discount / Slashed MRP</Label>
                    <Input
                      type="number"
                      step="1"
                      placeholder="899"
                      value={discountPrice}
                      onChange={(e) => setDiscountPrice(e.target.value)}
                      className="text-xs font-mono bg-zinc-50/50 h-10 sm:h-9"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-zinc-700">Product Image URL</Label>
                  <Input
                    placeholder="https://images.unsplash.com/... or uploaded photo URL"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className="text-xs bg-zinc-50/50 h-10 sm:h-9"
                  />
                  {imageUrl && (
                    <div className="mt-2 flex items-center gap-2 p-2 rounded-lg bg-zinc-50 border border-zinc-200/80">
                      <img
                        src={imageUrl}
                        alt="Preview"
                        className="size-10 object-cover rounded-md border"
                        onError={(e) => (e.currentTarget.style.display = "none")}
                      />
                      <span className="text-[11px] text-zinc-500 truncate">Image preview linked</span>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-zinc-700">Description & Care Details</Label>
                  <textarea
                    rows={3}
                    placeholder="Describe pot size, sunlight, water schedule, and special grower notes..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 p-2.5 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-950"
                  />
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
                  className="bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold h-10 sm:h-9 px-5"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="size-3.5 mr-2 animate-spin" /> Saving...
                    </>
                  ) : (
                    "Publish Listing"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Main Catalog Card */}
      <Card className="shadow-xs border-zinc-200/80 bg-white overflow-hidden">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 sm:pb-4 border-b border-zinc-100">
          <div>
            <CardTitle className="text-base font-semibold text-zinc-950 flex items-center gap-2">
              Active Listings
              <span className="text-xs font-normal text-zinc-400">({products.length} items)</span>
            </CardTitle>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 size-4 text-zinc-400" />
            <Input
              placeholder="Search products..."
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
              <p className="text-xs text-zinc-500">Loading catalog...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="h-40 flex flex-col items-center justify-center text-center p-6 text-zinc-500 text-xs">
              No products listed yet. Click &quot;Add Product / Plant&quot; to create your first listing.
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE VIEW (Visible on tablet & desktop) */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader className="bg-zinc-50/60">
                    <TableRow className="border-b border-zinc-100">
                      <TableHead className="pl-6">Product</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right pr-6">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-zinc-100">
                    {filtered.map((prod) => (
                      <TableRow key={prod.id} className="hover:bg-zinc-50/80 transition-colors">
                        <TableCell className="pl-6 py-3.5">
                          <div className="flex items-center gap-3">
                            {prod.media?.[0]?.url ? (
                              <img
                                src={prod.media[0].url}
                                alt={prod.name}
                                className="size-9 rounded-lg object-cover border border-zinc-200 shadow-2xs"
                              />
                            ) : (
                              <div className="size-9 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-400 border border-zinc-200">
                                <ImageIcon className="size-4" />
                              </div>
                            )}
                            <div>
                              <p className="font-semibold text-zinc-900 text-xs sm:text-sm">
                                {prod.name}
                              </p>
                              <p className="text-[11px] font-mono text-zinc-400">/{prod.slug}</p>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="py-3.5">
                          <Badge variant="secondary" className="text-[10px] font-medium bg-zinc-100 text-zinc-700">
                            {prod.category?.name || "General"}
                          </Badge>
                        </TableCell>

                        <TableCell className="py-3.5">
                          <div className="flex items-center gap-1.5 font-mono text-xs">
                            <span className="font-semibold text-zinc-900">
                              ₹{parseFloat(prod.basePrice).toFixed(0)}
                            </span>
                            {prod.discountPrice && (
                              <span className="line-through text-zinc-400 text-[11px]">
                                ₹{parseFloat(prod.discountPrice).toFixed(0)}
                              </span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="py-3.5">
                          <Badge
                            variant="outline"
                            className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] uppercase font-semibold"
                          >
                            Live
                          </Badge>
                        </TableCell>

                        <TableCell className="text-right pr-6 py-3.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 text-zinc-400 hover:text-rose-600 hover:bg-rose-50"
                            onClick={() => handleDelete(prod.id, prod.name)}
                            title="Delete Product"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* MOBILE PRODUCT CARDS (Clean, app-like native cards on smartphones) */}
              <div className="md:hidden divide-y divide-zinc-100">
                {filtered.map((prod) => (
                  <div key={prod.id} className="p-3.5 flex items-center justify-between gap-3 bg-white">
                    <div className="flex items-center gap-3 min-w-0">
                      {prod.media?.[0]?.url ? (
                        <img
                          src={prod.media[0].url}
                          alt={prod.name}
                          className="size-14 rounded-xl object-cover border border-zinc-200 shrink-0 shadow-2xs"
                        />
                      ) : (
                        <div className="size-14 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-400 border border-zinc-200 shrink-0">
                          <ImageIcon className="size-5" />
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-semibold text-zinc-950 text-xs sm:text-sm leading-tight truncate">
                            {prod.name}
                          </h3>
                        </div>
                        <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                          {prod.category?.name || "General"}
                        </p>
                        <div className="flex items-center gap-2 mt-1 font-mono text-xs">
                          <span className="font-bold text-zinc-900">
                            ₹{parseFloat(prod.basePrice).toFixed(0)}
                          </span>
                          {prod.discountPrice && (
                            <span className="line-through text-zinc-400 text-[11px]">
                              ₹{parseFloat(prod.discountPrice).toFixed(0)}
                            </span>
                          )}
                          <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded font-sans font-semibold border border-emerald-200">
                            Live
                          </span>
                        </div>
                      </div>
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-9 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                      onClick={() => handleDelete(prod.id, prod.name)}
                      title="Delete Product"
                    >
                      <Trash2 className="size-4" />
                    </Button>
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
