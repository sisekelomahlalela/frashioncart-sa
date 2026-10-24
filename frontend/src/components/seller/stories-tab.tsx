import { useState } from "react";
import {
  useBrandStories,
  type BrandStory,
  type StoryCategory,
} from "@/lib/brand-stories-store";
import {
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  Eye,
  CheckCircle2,
  Clock,
  Sparkles,
  ArrowRight,
  X,
  Upload,
} from "lucide-react";
import brand1 from "@/assets/brand1.jpg";
import p2 from "@/assets/p2.jpg";
import p4 from "@/assets/p4.jpg";

const CATEGORIES: StoryCategory[] = [
  "Atelier & Craft",
  "Heritage & Culture",
  "Collections & Runway",
  "Sustainable Textiles",
  "Designer Journal",
];

const PRESET_IMAGES = [
  { label: "Atelier Studio", url: brand1 },
  { label: "Hand-Tailored Suiting", url: p2 },
  { label: "Pleated Silk Craft", url: p4 },
];

export function StoriesTab({
  brandId,
  brandName,
  brandSlug,
  brandLocation,
  designerName,
}: {
  brandId: string;
  brandName: string;
  brandSlug?: string;
  brandLocation?: string;
  designerName?: string;
}) {
  const { getStoriesByBrand, createStory, updateStory, deleteStory, togglePublish } =
    useBrandStories();

  const brandStories = getStoriesByBrand(brandName);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStory, setEditingStory] = useState<BrandStory | null>(null);
  const [previewStory, setPreviewStory] = useState<BrandStory | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Form State
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [category, setCategory] = useState<StoryCategory>("Atelier & Craft");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [coverImage, setCoverImage] = useState(brand1);
  const [authorName, setAuthorName] = useState(designerName || brandName);
  const [authorRole, setAuthorRole] = useState("Founder & Creative Director");
  const [isPublished, setIsPublished] = useState(true);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleOpenCreate = () => {
    setEditingStory(null);
    setTitle("");
    setSubtitle("");
    setCategory("Atelier & Craft");
    setExcerpt("");
    setContent("");
    setCoverImage(brand1);
    setAuthorName(designerName || brandName);
    setAuthorRole("Founder & Creative Director");
    setIsPublished(true);
    setFormErrors({});
    setModalOpen(true);
  };

  const handleOpenEdit = (story: BrandStory) => {
    setEditingStory(story);
    setTitle(story.title);
    setSubtitle(story.subtitle || "");
    setCategory(story.category);
    setExcerpt(story.excerpt);
    setContent(story.content);
    setCoverImage(story.coverImage);
    setAuthorName(story.authorName);
    setAuthorRole(story.authorRole);
    setIsPublished(story.isPublished);
    setFormErrors({});
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!title.trim()) errors.title = "Story title is required.";
    if (!excerpt.trim()) errors.excerpt = "A short story summary is required for the front page.";
    if (!content.trim()) errors.content = "Story narrative cannot be empty.";

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    if (editingStory) {
      updateStory(editingStory.id, {
        title,
        subtitle,
        category,
        excerpt,
        content,
        coverImage,
        authorName,
        authorRole,
        isPublished,
      });
      showToast(`Updated "${title}" successfully.`);
    } else {
      createStory({
        brandId,
        brandName,
        brandSlug,
        brandLocation,
        title,
        subtitle,
        category,
        excerpt,
        content,
        coverImage,
        authorName,
        authorRole,
        isPublished,
      });
      showToast(`Published "${title}" to your brand journal.`);
    }

    setModalOpen(false);
  };

  return (
    <div className="space-y-8">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 rounded-lg bg-foreground text-background px-4 py-3 text-xs font-semibold shadow-2xl flex items-center gap-2 animate-in fade-in-50 slide-in-from-top-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <div className="eyebrow mb-2">Editorial &amp; Brand Journal</div>
          <h1 className="font-display text-4xl">Brand Stories</h1>
          <p className="mt-2 text-sm text-muted-foreground max-w-xl">
            Share the narratives, artisan textile processes, runway backstories, and craft heritage of{" "}
            <span className="font-medium text-foreground">{brandName}</span>. Published stories appear on
            the FrashionCart storefront for all shoppers to discover.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 bg-foreground text-background px-5 py-3 text-xs uppercase tracking-widest font-semibold hover:bg-foreground/90 transition shadow-sm cursor-pointer self-start sm:self-auto shrink-0"
        >
          <Plus className="h-4 w-4" /> Write New Story
        </button>
      </div>

      {/* Stories list */}
      {brandStories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center bg-secondary/20">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary">
            <BookOpen className="h-6 w-6" />
          </div>
          <h3 className="font-display text-2xl">No stories published yet</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground leading-relaxed">
            Invite shoppers into your atelier. Write your label's first story to showcase your artisan
            craftsmanship, textile sourcing, or collection inspiration directly on the FrashionCart
            homepage.
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mt-6 inline-flex items-center gap-2 bg-foreground text-background px-5 py-2.5 text-xs uppercase tracking-widest font-semibold hover:bg-foreground/90 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Write Your First Story
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {brandStories.map((story) => (
            <article
              key={story.id}
              className="group flex flex-col justify-between overflow-hidden rounded-lg border border-border bg-card shadow-sm hover:border-foreground/30 transition duration-300"
            >
              <div>
                <div className="relative aspect-[16/10] overflow-hidden bg-secondary">
                  <img
                    src={story.coverImage}
                    alt={story.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <span className="rounded bg-background/90 backdrop-blur px-2 py-0.5 text-[9px] uppercase tracking-wider font-semibold text-foreground">
                      {story.category}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[9px] uppercase tracking-wider font-semibold ${
                        story.isPublished
                          ? "bg-emerald-500/90 text-white"
                          : "bg-amber-500/90 text-black"
                      }`}
                    >
                      {story.isPublished ? "Published" : "Draft"}
                    </span>
                  </div>
                </div>

                <div className="p-5">
                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground mb-2">
                    <Clock className="h-3 w-3" />
                    <span>{story.readTimeMinutes} min read</span>
                    <span>·</span>
                    <span>{new Date(story.publishedAt).toLocaleDateString("en-ZA")}</span>
                  </div>

                  <h3 className="font-display text-xl leading-snug group-hover:text-primary transition line-clamp-2">
                    {story.title}
                  </h3>
                  {story.subtitle && (
                    <p className="mt-1 text-xs text-muted-foreground font-medium line-clamp-1">
                      {story.subtitle}
                    </p>
                  )}
                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground line-clamp-3">
                    {story.excerpt}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs bg-secondary/10">
                <button
                  type="button"
                  onClick={() => setPreviewStory(story)}
                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" /> Preview
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      togglePublish(story.id);
                      showToast(
                        story.isPublished
                          ? `Story moved to Drafts.`
                          : `Story published live to storefront!`
                      );
                    }}
                    className={`rounded px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition cursor-pointer ${
                      story.isPublished
                        ? "border border-border text-muted-foreground hover:bg-secondary"
                        : "bg-emerald-600 text-white hover:bg-emerald-500"
                    }`}
                  >
                    {story.isPublished ? "Unpublish" : "Publish"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(story)}
                    className="p-1.5 text-muted-foreground hover:text-foreground transition cursor-pointer"
                    title="Edit Story"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Are you sure you want to delete "${story.title}"?`)) {
                        deleteStory(story.id);
                        showToast("Story deleted.");
                      }
                    }}
                    className="p-1.5 text-muted-foreground hover:text-destructive transition cursor-pointer"
                    title="Delete Story"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* MODAL: WRITE / EDIT STORY */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-inverse/70 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl border border-border bg-background p-6 shadow-2xl space-y-6 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-border pb-4">
              <div>
                <div className="eyebrow mb-1 text-primary">
                  {editingStory ? "Edit Brand Story" : "New Brand Story"}
                </div>
                <h2 className="font-display text-2xl">
                  {editingStory ? "Refine Your Atelier Story" : "Compose a Brand Story"}
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Stories published by verified brand owners are showcased directly on the FrashionCart
                  home screen.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg cursor-pointer p-1"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5 text-xs">
              {/* Title & Subtitle */}
              <div className="space-y-1.5">
                <label className="font-medium text-foreground block">
                  Story Headline / Title <span className="text-destructive">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Woven from the Earth: The Story Behind Our Mohair Coats"
                  className="w-full rounded border border-border bg-background px-3 py-2 text-sm outline-none focus:border-foreground"
                />
                {formErrors.title && <p className="text-destructive text-[11px]">{formErrors.title}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="font-medium text-foreground block">Subtitle / Subheading</label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="e.g. Inside our Karoo spinning atelier"
                    className="w-full rounded border border-border bg-background px-3 py-2 text-xs outline-none focus:border-foreground"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-medium text-foreground block">Story Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as StoryCategory)}
                    className="w-full rounded border border-border bg-background px-3 py-2 text-xs outline-none focus:border-foreground"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Cover Image Selection */}
              <div className="space-y-2">
                <label className="font-medium text-foreground block">
                  Cover Photography
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {PRESET_IMAGES.map((img) => (
                    <button
                      key={img.label}
                      type="button"
                      onClick={() => setCoverImage(img.url)}
                      className={`relative aspect-[16/10] overflow-hidden rounded border text-left transition cursor-pointer ${
                        coverImage === img.url
                          ? "ring-2 ring-primary border-primary"
                          : "border-border opacity-70 hover:opacity-100"
                      }`}
                    >
                      <img src={img.url} alt="" className="h-full w-full object-cover" />
                      <span className="absolute bottom-1 left-1.5 rounded bg-background/90 backdrop-blur px-1.5 py-0.5 text-[9px] font-semibold">
                        {img.label}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="pt-1">
                  <input
                    type="url"
                    value={coverImage}
                    onChange={(e) => setCoverImage(e.target.value)}
                    placeholder="Or enter custom image URL (https://...)"
                    className="w-full rounded border border-border bg-background px-3 py-2 text-[11px] font-mono outline-none focus:border-foreground"
                  />
                </div>
              </div>

              {/* Front Page Excerpt */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-medium text-foreground block">
                    Homepage Card Excerpt <span className="text-destructive">*</span>
                  </label>
                  <span className="text-[10px] text-muted-foreground">
                    1-2 concise sentences shown on the front page card
                  </span>
                </div>
                <textarea
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  placeholder="A brief summary that hooks the reader on the homepage scroll..."
                  rows={2}
                  className="w-full rounded border border-border bg-background px-3 py-2 text-xs outline-none focus:border-foreground"
                />
                {formErrors.excerpt && (
                  <p className="text-destructive text-[11px]">{formErrors.excerpt}</p>
                )}
              </div>

              {/* Full Narrative Content */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-medium text-foreground block">
                    Full Story Narrative <span className="text-destructive">*</span>
                  </label>
                  <span className="text-[10px] text-muted-foreground">
                    The full article displayed when readers click "Read story"
                  </span>
                </div>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Share the full story: the artisans involved, the heritage of the silhouettes, the fabrics chosen, the local traditions honored..."
                  rows={8}
                  className="w-full rounded border border-border bg-background p-3 text-xs leading-relaxed outline-none focus:border-foreground"
                />
                {formErrors.content && (
                  <p className="text-destructive text-[11px]">{formErrors.content}</p>
                )}
              </div>

              {/* Author & Visibility */}
              <div className="grid gap-4 sm:grid-cols-2 border-t border-border pt-4">
                <div className="space-y-1.5">
                  <label className="font-medium text-foreground block">Author Byline</label>
                  <input
                    type="text"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="e.g. Sipho Sithole"
                    className="w-full rounded border border-border bg-background px-3 py-2 text-xs outline-none focus:border-foreground"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-medium text-foreground block">Author Role / Title</label>
                  <input
                    type="text"
                    value={authorRole}
                    onChange={(e) => setAuthorRole(e.target.value)}
                    placeholder="e.g. Founder & Couturier"
                    className="w-full rounded border border-border bg-background px-3 py-2 text-xs outline-none focus:border-foreground"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="publishToggle"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="rounded border-border"
                />
                <label
                  htmlFor="publishToggle"
                  className="text-xs text-foreground cursor-pointer font-medium select-none"
                >
                  Publish live to the FrashionCart storefront immediately
                </label>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded border border-border px-4 py-2 text-xs text-muted-foreground hover:bg-secondary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded bg-foreground text-background px-6 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-foreground/90 transition shadow cursor-pointer"
                >
                  {editingStory ? "Save Changes" : "Publish Story"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: READER PREVIEW */}
      {previewStory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-inverse/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl border border-border bg-background shadow-2xl my-8 max-h-[92vh] overflow-y-auto">
            <div className="relative aspect-[16/9] w-full bg-secondary">
              <img
                src={previewStory.coverImage}
                alt={previewStory.title}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setPreviewStory(null)}
                className="absolute top-4 right-4 rounded-full bg-background/80 backdrop-blur p-2 text-foreground hover:bg-background transition shadow cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="absolute bottom-4 left-4 flex items-center gap-2">
                <span className="rounded bg-background/90 backdrop-blur px-2.5 py-1 text-[10px] uppercase tracking-wider font-semibold">
                  {previewStory.category}
                </span>
                <span className="rounded bg-primary text-primary-foreground px-2.5 py-1 text-[10px] uppercase tracking-wider font-semibold">
                  By {previewStory.brandName}
                </span>
              </div>
            </div>

            <div className="p-8 space-y-6">
              <div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                  <span>{previewStory.readTimeMinutes} min read</span>
                  <span>·</span>
                  <span>Published {new Date(previewStory.publishedAt).toLocaleDateString("en-ZA")}</span>
                </div>
                <h1 className="font-display text-3xl sm:text-4xl leading-tight">
                  {previewStory.title}
                </h1>
                {previewStory.subtitle && (
                  <p className="mt-2 text-base text-muted-foreground font-medium">
                    {previewStory.subtitle}
                  </p>
                )}
                <div className="mt-4 flex items-center gap-2.5 border-y border-border py-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary font-display text-xs">
                    {previewStory.authorName.slice(0, 1)}
                  </div>
                  <div>
                    <div className="text-xs font-semibold">{previewStory.authorName}</div>
                    <div className="text-[10px] text-muted-foreground">{previewStory.authorRole}</div>
                  </div>
                </div>
              </div>

              <div className="space-y-4 text-sm leading-relaxed text-foreground/90 whitespace-pre-line font-serif">
                {previewStory.content}
              </div>

              <div className="rounded-lg border border-border bg-secondary/30 p-4 flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                    Designer Atelier
                  </div>
                  <div className="font-display text-lg">{previewStory.brandName}</div>
                  <div className="text-xs text-muted-foreground">
                    {previewStory.brandLocation || "South Africa"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewStory(null)}
                  className="inline-flex items-center gap-2 bg-foreground text-background px-4 py-2 text-xs uppercase tracking-wider font-semibold"
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
