import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import brand1 from "@/assets/brand1.jpg";
import p2 from "@/assets/p2.jpg";
import p4 from "@/assets/p4.jpg";

export type StoryCategory =
  | "Atelier & Craft"
  | "Heritage & Culture"
  | "Collections & Runway"
  | "Sustainable Textiles"
  | "Designer Journal";

export type BrandStory = {
  id: string;
  brandId: string;
  brandName: string;
  brandSlug: string;
  brandLocation?: string;
  title: string;
  subtitle?: string;
  category: StoryCategory;
  excerpt: string;
  content: string;
  coverImage: string;
  authorName: string;
  authorRole: string;
  publishedAt: string;
  isPublished: boolean;
  isFeatured?: boolean;
  readTimeMinutes: number;
};

export type CreateStoryInput = {
  brandId: string;
  brandName: string;
  brandSlug?: string;
  brandLocation?: string;
  title: string;
  subtitle?: string;
  category?: StoryCategory;
  excerpt: string;
  content: string;
  coverImage?: string;
  authorName?: string;
  authorRole?: string;
  isPublished?: boolean;
  isFeatured?: boolean;
};

type BrandStoriesContextType = {
  stories: BrandStory[];
  publishedStories: BrandStory[];
  getStoriesByBrand: (brandNameOrSlug: string) => BrandStory[];
  createStory: (input: CreateStoryInput) => BrandStory;
  updateStory: (id: string, patch: Partial<BrandStory>) => void;
  deleteStory: (id: string) => void;
  togglePublish: (id: string) => void;
};

const BrandStoriesContext = createContext<BrandStoriesContextType | null>(null);
const STORAGE_KEY = "frashioncart.brand_stories";

const DEFAULT_COVER_IMAGE = brand1;

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function estimateReadTime(text: string): number {
  const words = text.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

export function BrandStoriesProvider({ children }: { children: ReactNode }) {
  const [stories, setStories] = useState<BrandStory[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setStories(parsed);
        }
      }
    } catch {
      setStories([]);
    }
  }, []);

  const persist = (next: BrandStory[]) => {
    setStories(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      console.warn("Could not persist brand stories", e);
    }
  };

  const publishedStories = useMemo(() => {
    return stories
      .filter((s) => s.isPublished)
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  }, [stories]);

  const getStoriesByBrand = (brandNameOrSlug: string) => {
    const term = brandNameOrSlug.toLowerCase().trim();
    return stories.filter(
      (s) => s.brandName.toLowerCase() === term || s.brandSlug === term || s.brandId === term
    );
  };

  const createStory = (input: CreateStoryInput): BrandStory => {
    const slug = input.brandSlug || slugify(input.brandName);
    const readTime = estimateReadTime(`${input.title} ${input.excerpt} ${input.content}`);

    const newStory: BrandStory = {
      id: `story-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      brandId: input.brandId,
      brandName: input.brandName,
      brandSlug: slug,
      brandLocation: input.brandLocation || "South Africa",
      title: input.title.trim(),
      subtitle: input.subtitle?.trim(),
      category: input.category || "Atelier & Craft",
      excerpt: input.excerpt.trim(),
      content: input.content.trim(),
      coverImage: input.coverImage || DEFAULT_COVER_IMAGE,
      authorName: input.authorName || input.brandName,
      authorRole: input.authorRole || "Creative Director",
      publishedAt: new Date().toISOString(),
      isPublished: input.isPublished !== undefined ? input.isPublished : true,
      isFeatured: Boolean(input.isFeatured),
      readTimeMinutes: readTime,
    };

    const next = [newStory, ...stories];
    persist(next);
    return newStory;
  };

  const updateStory = (id: string, patch: Partial<BrandStory>) => {
    const next = stories.map((s) => {
      if (s.id !== id) return s;
      const updated = { ...s, ...patch };
      if (patch.content || patch.title || patch.excerpt) {
        updated.readTimeMinutes = estimateReadTime(
          `${updated.title} ${updated.excerpt} ${updated.content}`
        );
      }
      return updated;
    });
    persist(next);
  };

  const deleteStory = (id: string) => {
    const next = stories.filter((s) => s.id !== id);
    persist(next);
  };

  const togglePublish = (id: string) => {
    const next = stories.map((s) => (s.id === id ? { ...s, isPublished: !s.isPublished } : s));
    persist(next);
  };

  return (
    <BrandStoriesContext.Provider
      value={{
        stories,
        publishedStories,
        getStoriesByBrand,
        createStory,
        updateStory,
        deleteStory,
        togglePublish,
      }}
    >
      {children}
    </BrandStoriesContext.Provider>
  );
}

export function useBrandStories() {
  const ctx = useContext(BrandStoriesContext);
  if (!ctx) throw new Error("useBrandStories must be used within BrandStoriesProvider");
  return ctx;
}
