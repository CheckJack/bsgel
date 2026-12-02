import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedBlogPostBySlug, getPublishedBlogPosts } from "@/lib/blog-public";
import { buildBlogFaqJsonLd, buildBlogPostJsonLd, buildBlogPostMetadata } from "@/lib/seo/blog-seo";
import { parseBlogFaq } from "@/lib/blog-faq";
import { BlogArticle } from "./blog-article";
import type { NewsPost } from "@/components/blog/news-utils";

export const revalidate = 300;

type BlogDetailPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: BlogDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedBlogPostBySlug(slug);
  if (!post) {
    return {
      title: "Artigo | BIO News",
      description: "Leia este artigo na BIO News by Bio Sculpture.",
    };
  }

  return buildBlogPostMetadata({
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    content: post.content,
    image: post.image,
    imageAlt: post.imageAlt,
    heroImage: post.heroImage,
    heroImageAlt: post.heroImageAlt,
    seoTitle: post.seoTitle,
    seoDescription: post.seoDescription,
    publishedAt: post.publishedAt,
  });
}

export default async function BlogDetailPage({ params }: BlogDetailPageProps) {
  const { slug } = await params;
  const [post, sidebarPosts] = await Promise.all([
    getPublishedBlogPostBySlug(slug),
    getPublishedBlogPosts(),
  ]);

  if (!post) {
    notFound();
  }

  const jsonLd = buildBlogPostJsonLd({
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    content: post.content,
    image: post.image,
    heroImage: post.heroImage,
    seoTitle: post.seoTitle,
    seoDescription: post.seoDescription,
    publishedAt: post.publishedAt,
    author: post.author,
  });
  const faqJsonLd = buildBlogFaqJsonLd(parseBlogFaq(post.faq));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      )}
      <BlogArticle
        post={{ ...(post as NewsPost), faq: parseBlogFaq(post.faq) }}
        sidebarPosts={sidebarPosts}
      />
    </>
  );
}
