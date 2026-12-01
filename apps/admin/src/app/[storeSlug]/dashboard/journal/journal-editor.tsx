"use client";

import { useState } from "react";
import { Plus, BookOpen, Sparkles, Image as ImageIcon, Send, X, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useRouter } from "next/navigation";

export function JournalEditor({ storeSlug }: { storeSlug: string }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    categoryId: "seasonal-care",
    coverImage: "/images/hero-rooftop.png",
    readTime: "4 min read",
    authorName: "Abhay Sen",
    authorRole: "Founder & Master Grower",
    authorBio: "Cultivating acclimatised indoor foliage on a South Kolkata terrace.",
    excerpt: "",
    leadParagraph: "",
    bodyText: "",
    stepsHeading: "Essential Care Routine",
    step1Title: "",
    step1Detail: "",
    step2Title: "",
    step2Detail: "",
    careTip: "Keep in bright indirect light and water only when the top 2 inches feel dry.",
    featuredProductSlugs: "monstera-deliciosa, peace-lily",
  });

  const categories = [
    { id: "seasonal-care", label: "Seasonal Care" },
    { id: "urban-gardening", label: "Urban Gardening" },
    { id: "plant-styling", label: "Plant Styling" },
    { id: "rare-exotics", label: "Rare Exotics" },
    { id: "soil-fertilizers", label: "Soil & Fertilizers" },
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.title || !formData.excerpt) {
      alert("Please provide at least a title and short excerpt.");
      return;
    }

    setIsSubmitting(true);
    try {
      const steps = [];
      if (formData.step1Title) steps.push({ title: formData.step1Title, detail: formData.step1Detail });
      if (formData.step2Title) steps.push({ title: formData.step2Title, detail: formData.step2Detail });

      const bodyParagraphs = formData.bodyText
        .split("\n\n")
        .map((p) => p.trim())
        .filter(Boolean);

      const productSlugs = formData.featuredProductSlugs
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch(`/api/storefront/${storeSlug}/journal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title,
          excerpt: formData.excerpt,
          categoryId: formData.categoryId,
          coverImage: formData.coverImage,
          readTime: formData.readTime,
          authorName: formData.authorName,
          authorRole: formData.authorRole,
          authorBio: formData.authorBio,
          leadParagraph: formData.leadParagraph || formData.excerpt,
          bodyParagraphs,
          stepsHeading: formData.stepsHeading,
          steps,
          careTip: formData.careTip,
          featuredProductSlugs: productSlugs,
        }),
      });

      if (res.ok) {
        setIsOpen(false);
        setFormData({
          title: "",
          categoryId: "seasonal-care",
          coverImage: "/images/hero-rooftop.png",
          readTime: "4 min read",
          authorName: "Abhay Sen",
          authorRole: "Founder & Master Grower",
          authorBio: "Cultivating acclimatised indoor foliage on a South Kolkata terrace.",
          excerpt: "",
          leadParagraph: "",
          bodyText: "",
          stepsHeading: "Essential Care Routine",
          step1Title: "",
          step1Detail: "",
          step2Title: "",
          step2Detail: "",
          careTip: "Keep in bright indirect light and water only when the top 2 inches feel dry.",
          featuredProductSlugs: "monstera-deliciosa, peace-lily",
        });
        router.refresh();
      } else {
        alert("Failed to save article. Please verify inputs.");
      }
    } catch (err) {
      console.error("Journal save error:", err);
      alert("Error saving article.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-zinc-900">Articles &amp; Care Masterclasses</h2>
          <p className="text-xs text-zinc-500">Create rich blog articles with images and linked plant products.</p>
        </div>
        <Button
          onClick={() => setIsOpen(!isOpen)}
          className="bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl gap-2 font-medium"
        >
          {isOpen ? <X className="size-4" /> : <Plus className="size-4" />}
          {isOpen ? "Close Editor" : "Write New Journal Article"}
        </Button>
      </div>

      {isOpen && (
        <Card className="border-emerald-200 bg-white shadow-md rounded-2xl animate-in fade-in slide-in-from-top-2">
          <CardHeader className="border-b border-zinc-100 pb-4">
            <CardTitle className="text-xl flex items-center gap-2">
              <BookOpen className="size-5 text-emerald-600" /> Plant Care Blog / Masterclass Studio
            </CardTitle>
            <CardDescription>
              Write in-depth botanical articles. Published articles immediately go live in your storefront’s /journal directory.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2 md:col-span-2">
                  <Label className="text-xs font-bold text-zinc-900">Article Title *</Label>
                  <Input
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. Acclimatising Nursery Plants to North-Facing Balconies"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold text-zinc-900">Category</Label>
                  <select
                    value={formData.categoryId}
                    onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                    className="h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:ring-1 focus:ring-zinc-950"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold text-zinc-900">Read Time</Label>
                  <Input
                    value={formData.readTime}
                    onChange={(e) => setFormData({ ...formData, readTime: e.target.value })}
                    placeholder="e.g. 5 min read"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label className="text-xs font-bold text-zinc-900">Cover Image URL</Label>
                  <Input
                    value={formData.coverImage}
                    onChange={(e) => setFormData({ ...formData, coverImage: e.target.value })}
                    placeholder="https://... or /images/hero-rooftop.png"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold text-zinc-900">Author Name</Label>
                  <Input
                    value={formData.authorName}
                    onChange={(e) => setFormData({ ...formData, authorName: e.target.value })}
                    placeholder="Abhay Sen"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold text-zinc-900">Author Role</Label>
                  <Input
                    value={formData.authorRole}
                    onChange={(e) => setFormData({ ...formData, authorRole: e.target.value })}
                    placeholder="Founder & Master Grower"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label className="text-xs font-bold text-zinc-900">Short Summary / Excerpt *</Label>
                  <textarea
                    required
                    rows={2}
                    value={formData.excerpt}
                    onChange={(e) => setFormData({ ...formData, excerpt: e.target.value })}
                    placeholder="A 1-2 sentence teaser that hooks readers on Google and social media..."
                    className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 outline-none focus:ring-1 focus:ring-zinc-950"
                  />
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label className="text-xs font-bold text-zinc-900">Main Article Content</Label>
                  <textarea
                    rows={6}
                    value={formData.bodyText}
                    onChange={(e) => setFormData({ ...formData, bodyText: e.target.value })}
                    placeholder="Write your article paragraphs here. Separate paragraphs with a blank line..."
                    className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 outline-none focus:ring-1 focus:ring-zinc-950 font-sans"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold text-zinc-900">Step 1: Heading &amp; Instruction</Label>
                  <Input
                    value={formData.step1Title}
                    onChange={(e) => setFormData({ ...formData, step1Title: e.target.value })}
                    placeholder="e.g. 1. Acclimatise in Indirect Light"
                    className="h-10 text-xs mb-2"
                  />
                  <Input
                    value={formData.step1Detail}
                    onChange={(e) => setFormData({ ...formData, step1Detail: e.target.value })}
                    placeholder="Keep the plant shaded for the first 3 days..."
                    className="h-10 text-xs"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold text-zinc-900">Step 2: Heading &amp; Instruction</Label>
                  <Input
                    value={formData.step2Title}
                    onChange={(e) => setFormData({ ...formData, step2Title: e.target.value })}
                    placeholder="e.g. 2. Soil Moisture Calibration"
                    className="h-10 text-xs mb-2"
                  />
                  <Input
                    value={formData.step2Detail}
                    onChange={(e) => setFormData({ ...formData, step2Detail: e.target.value })}
                    placeholder="Check soil with a finger test before adding water..."
                    className="h-10 text-xs"
                  />
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label className="text-xs font-bold text-zinc-900">Grower&apos;s Pro Tip</Label>
                  <Input
                    value={formData.careTip}
                    onChange={(e) => setFormData({ ...formData, careTip: e.target.value })}
                    placeholder="e.g. Mist leaves early morning to preserve natural humidity without inviting fungi."
                    className="h-11"
                  />
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label className="text-xs font-bold text-zinc-900">Featured Store Products (Comma-separated slugs)</Label>
                  <Input
                    value={formData.featuredProductSlugs}
                    onChange={(e) => setFormData({ ...formData, featuredProductSlugs: e.target.value })}
                    placeholder="e.g. monstera-deliciosa, golden-money-plant, peace-lily"
                    className="h-11"
                  />
                  <p className="text-[11px] text-zinc-500">
                    These plants will appear as high-converting cross-sell recommendation cards at the bottom of the article.
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-zinc-100">
                <Button type="button" variant="outline" onClick={() => setIsOpen(false)} className="rounded-xl">
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl gap-2 font-semibold"
                >
                  <Send className="size-4" />
                  {isSubmitting ? "Publishing Guide..." : "Publish to Storefront Journal"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
