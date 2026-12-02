"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Card, CardContent } from "@/components/ui/card";
import { BlogImageUpload } from "@/components/admin/blog-image-upload";
import { BlogFaqEditor } from "@/components/admin/blog-faq-editor";
import { BlogNewsletterDialog } from "@/components/admin/blog-newsletter-dialog";
import { useLanguage } from "@/contexts/language-context";
import {
  resolveBlogImageForSave,
  type ImagePreview,
} from "@/lib/blog-images";
import { parseBlogFaq, type BlogFaqItem } from "@/lib/blog-faq";
import { toDatetimeLocalValue } from "@/lib/blog";

type BlogStatus = "DRAFT" | "PUBLISHED";

interface Blog {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  image: string | null;
  imageAlt: string | null;
  heroImage: string | null;
  heroImageAlt: string | null;
  author: string | null;
  heyzineEmbedUrl: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  faq?: BlogFaqItem[] | null;
  status: BlogStatus;
  publishedAt: string | null;
  scheduledFor: string | null;
}

export default function EditBlogPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const params = useParams();
  const { data: session } = useSession();
  const blogId = params.id as string;

  const [blog, setBlog] = useState<Blog | null>(null);
  const [newsletterOpen, setNewsletterOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    slug: "",
    excerpt: "",
    content: "",
    author: "",
    heyzineEmbedUrl: "",
    seoTitle: "",
    seoDescription: "",
    imageAlt: "",
    heroImageAlt: "",
    scheduledFor: "",
    status: "DRAFT" as BlogStatus,
  });
  const [faqItems, setFaqItems] = useState<BlogFaqItem[]>([]);
  const [image, setImage] = useState<ImagePreview | null>(null);
  const [heroImage, setHeroImage] = useState<ImagePreview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (blogId) {
      fetchBlog();
    }
  }, [blogId]);

  const fetchBlog = async () => {
    try {
      const res = await fetch(`/api/blogs/${blogId}`);
      if (res.ok) {
        const data = await res.json();
        setBlog(data);
        setFormData({
          title: data.title || "",
          slug: data.slug || "",
          excerpt: data.excerpt || "",
          content: data.content || "",
          author: data.author || "",
          heyzineEmbedUrl: data.heyzineEmbedUrl || "",
          seoTitle: data.seoTitle || "",
          seoDescription: data.seoDescription || "",
          imageAlt: data.imageAlt || "",
          heroImageAlt: data.heroImageAlt || "",
          scheduledFor: toDatetimeLocalValue(data.scheduledFor),
          status: data.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
        });
        setFaqItems(parseBlogFaq(data.faq));
        if (data.image) {
          setImage({ url: data.image });
        }
        if (data.heroImage) {
          setHeroImage({ url: data.heroImage });
        }
      } else {
        setError(t("admin.blogs.notFound"));
      }
    } catch (fetchError) {
      console.error("Failed to fetch blog:", fetchError);
      setError(t("admin.blogs.loadFailed"));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!formData.title.trim() || !formData.slug.trim()) {
      setError(t("admin.blogs.titleSlugRequired"));
      return;
    }

    setIsSaving(true);

    try {
      const [imageUrl, heroImageUrl] = await Promise.all([
        resolveBlogImageForSave(image, blog?.image),
        resolveBlogImageForSave(heroImage, blog?.heroImage),
      ]);

      const blogData: Record<string, unknown> = {
        title: formData.title.trim(),
        slug: formData.slug.trim(),
        excerpt: formData.excerpt || null,
        content: formData.content || "",
        author: formData.author || null,
        heyzineEmbedUrl: formData.heyzineEmbedUrl.trim() || null,
        seoTitle: formData.seoTitle.trim() || null,
        seoDescription: formData.seoDescription.trim() || null,
        imageAlt: formData.imageAlt.trim() || null,
        heroImageAlt: formData.heroImageAlt.trim() || null,
        scheduledFor: formData.scheduledFor
          ? new Date(formData.scheduledFor).toISOString()
          : null,
        faq: faqItems,
        status: formData.status,
      };

      if (imageUrl !== undefined) {
        blogData.image = imageUrl;
      }

      if (heroImageUrl !== undefined) {
        blogData.heroImage = heroImageUrl;
      }

      const res = await fetch(`/api/blogs/${blogId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(blogData),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        router.push("/admin/blogs");
      } else {
        setError(data.error || t("admin.blogs.updateFailed"));
      }
    } catch (saveError) {
      console.error("Failed to update blog:", saveError);
      setError(
        saveError instanceof Error
          ? saveError.message
          : "An error occurred while updating the blog post. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (!session || session.user.role !== "ADMIN") {
    return null;
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-2 border-brand-champagne/25 border-t-pink-900"></div>
      </div>
    );
  }

  if (!blog) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <p className="text-brand-champagne dark:text-white/50 mb-4">{error || t("admin.blogs.notFound")}</p>
          <Button onClick={() => router.push("/admin/blogs")}>
            Back to Blogs
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("admin.blogs.editTitle")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("marketing.title")} · {t("sidebar.blogs")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/admin/blogs")}
          disabled={isSaving}
        >
          {t("common.cancel")}
        </Button>
      </div>

      {error && (
        <div className="mb-6 p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-md">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
            <CardContent className="p-6 space-y-6">
              <div>
                <label htmlFor="title" className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                  Title <span className="text-red-500">*</span>
                </label>
                <Input
                  id="title"
                  placeholder={t("admin.blogs.titlePlaceholder")}
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                  className="w-full"
                />
              </div>

              <div>
                <label htmlFor="slug" className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                  Slug <span className="text-red-500">*</span>
                </label>
                <Input
                  id="slug"
                  placeholder="blog-post-slug"
                  value={formData.slug}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                    })
                  }
                  required
                  className="w-full"
                />
                <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">URL-friendly version of the title</p>
              </div>

              <div>
                <label htmlFor="excerpt" className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                  Excerpt
                </label>
                <Textarea
                  id="excerpt"
                  placeholder={t("admin.blogs.excerptPlaceholder")}
                  value={formData.excerpt}
                  onChange={(e) => setFormData({ ...formData, excerpt: e.target.value })}
                  rows={3}
                  className="w-full"
                />
                <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                  A brief summary that appears in blog listings
                </p>
              </div>

              <div>
                <label htmlFor="content" className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                  Content <span className="text-red-500">*</span>
                </label>
                <RichTextEditor
                  content={formData.content}
                  onChange={(html) => setFormData({ ...formData, content: html })}
                  placeholder="Write your blog post content here... Use the toolbar to format your text."
                  imageUploadHint="Recommended size: 1200 × 675 px (16:9). Images are uploaded to the server (max 8 MB)."
                />
              </div>

              <div>
                <label
                  htmlFor="heyzineEmbedUrl"
                  className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                >
                  {t("admin.blogs.heyzineEmbed")}
                </label>
                <Textarea
                  id="heyzineEmbedUrl"
                  placeholder={t("admin.blogs.heyzineEmbedPlaceholder")}
                  value={formData.heyzineEmbedUrl}
                  onChange={(e) =>
                    setFormData({ ...formData, heyzineEmbedUrl: e.target.value })
                  }
                  rows={3}
                  className="w-full font-mono text-xs"
                />
                <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                  {t("admin.blogs.heyzineEmbedHint")}
                </p>
              </div>

              <BlogFaqEditor items={faqItems} onChange={setFaqItems} />

              <Card className="border-brand-champagne/15 bg-[#f7f5f2]/60 shadow-none dark:border-white/10 dark:bg-white/[0.03]">
                <CardContent className="space-y-4 p-4 sm:p-5">
                  <div>
                    <h3 className="text-lg font-semibold text-[#211f1c] dark:text-white">
                      {t("admin.blogs.seoSection")}
                    </h3>
                    <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                      {t("admin.blogs.seoHint")}
                    </p>
                  </div>
                  <div>
                    <label
                      htmlFor="seoTitle"
                      className="mb-2 block text-sm font-medium text-[#211f1c] dark:text-white/80"
                    >
                      {t("admin.blogs.seoTitle")}
                    </label>
                    <Input
                      id="seoTitle"
                      value={formData.seoTitle}
                      onChange={(e) =>
                        setFormData({ ...formData, seoTitle: e.target.value })
                      }
                      placeholder={t("admin.blogs.seoTitlePlaceholder")}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="seoDescription"
                      className="mb-2 block text-sm font-medium text-[#211f1c] dark:text-white/80"
                    >
                      {t("admin.blogs.seoDescription")}
                    </label>
                    <Textarea
                      id="seoDescription"
                      value={formData.seoDescription}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          seoDescription: e.target.value,
                        })
                      }
                      placeholder={t("admin.blogs.seoDescriptionPlaceholder")}
                      rows={3}
                      className="w-full"
                    />
                  </div>
                </CardContent>
              </Card>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
            <CardContent className="p-6 space-y-4">
              <h3 className="text-lg font-semibold text-[#211f1c] dark:text-white mb-4">
                {t("admin.blogs.publishSettings")}
              </h3>

              <div>
                <label htmlFor="status" className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                  {t("admin.blogs.colStatus")}
                </label>
                <select
                  id="status"
                  className="flex h-10 w-full rounded-lg border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                  value={formData.status}
                  onChange={(e) =>
                    setFormData({ ...formData, status: e.target.value as BlogStatus })
                  }
                >
                  <option value="DRAFT">{t("admin.blogs.draft")}</option>
                  <option value="PUBLISHED">{t("admin.blogs.published")}</option>
                </select>
                <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                  {t("admin.blogs.publishHint")}
                </p>
              </div>

              <div>
                <label
                  htmlFor="scheduledFor"
                  className="mb-2 block text-sm font-medium text-[#211f1c] dark:text-white/80"
                >
                  {t("admin.blogs.scheduleFor")}
                </label>
                <Input
                  id="scheduledFor"
                  type="datetime-local"
                  value={formData.scheduledFor}
                  onChange={(e) =>
                    setFormData({ ...formData, scheduledFor: e.target.value })
                  }
                  className="w-full"
                />
                <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                  {t("admin.blogs.scheduleHint")}
                </p>
                {formData.scheduledFor ? (
                  <button
                    type="button"
                    className="mt-2 text-xs text-pink-900 underline-offset-2 hover:underline dark:text-brand-sweet-bianca"
                    onClick={() =>
                      setFormData({ ...formData, scheduledFor: "" })
                    }
                  >
                    {t("admin.blogs.clearSchedule")}
                  </button>
                ) : null}
              </div>

              {blog.publishedAt && (
                <p className="text-xs text-brand-champagne dark:text-white/45">
                  {t("admin.blogs.firstPublished")}:{" "}
                  {new Date(blog.publishedAt).toLocaleString()}
                </p>
              )}

              <div>
                <label htmlFor="author" className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                  {t("admin.blogs.colAuthor")}
                </label>
                <Input
                  id="author"
                  placeholder={t("admin.blogs.authorPlaceholder")}
                  value={formData.author}
                  onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                  className="w-full"
                />
              </div>
            </CardContent>
          </Card>

          <BlogImageUpload
            title={t("admin.blogs.thumbnail")}
            description={t("admin.blogs.thumbnailHint")}
            image={image}
            onImageChange={setImage}
            altText={formData.imageAlt}
            onAltTextChange={(v) => setFormData({ ...formData, imageAlt: v })}
            inputId="blog-thumbnail-image-edit"
          />

          <BlogImageUpload
            title={t("admin.blogs.heroPhoto")}
            description={t("admin.blogs.heroPhotoHint")}
            image={heroImage}
            onImageChange={setHeroImage}
            altText={formData.heroImageAlt}
            onAltTextChange={(v) =>
              setFormData({ ...formData, heroImageAlt: v })
            }
            inputId="blog-hero-image-edit"
          />

          <div className="flex flex-col gap-3">
            <Button
              type="submit"
              disabled={isSaving}
              className="w-full bg-brand-black text-white hover:bg-pink-900 font-medium"
            >
              {isSaving
                ? "Saving..."
                : formData.status === "PUBLISHED"
                ? "Update & Publish"
                : "Save Changes"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={isSaving}
              onClick={() =>
                window.open(`/blog/preview/${blogId}`, "_blank", "noopener,noreferrer")
              }
            >
              {t("admin.blogs.previewPost")}
            </Button>
            <p className="text-center text-xs text-brand-champagne dark:text-white/45">
              {t("admin.blogs.previewHint")}
            </p>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={isSaving}
              onClick={() => setNewsletterOpen(true)}
            >
              {t("admin.blogs.newsletter.sendEmail")}
            </Button>
            <Button
              type="button"
              onClick={() => router.push("/admin/blogs")}
              disabled={isSaving}
              variant="outline"
              className="w-full border-2 border-brand-champagne/25 dark:border-white/10 text-[#211f1c] dark:text-white/80 font-medium"
            >
              Cancel
            </Button>
          </div>
        </div>
      </form>

      <BlogNewsletterDialog
        open={newsletterOpen}
        blogId={blogId}
        blogTitle={formData.title || blog.title}
        onClose={() => setNewsletterOpen(false)}
      />
    </div>
  );
}
