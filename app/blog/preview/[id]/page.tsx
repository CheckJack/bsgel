import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getBlogPostByIdForPreview,
  getPublishedBlogPosts,
} from "@/lib/blog-public";
import { BlogArticle } from "@/app/blog/[slug]/blog-article";
import type { NewsPost } from "@/components/blog/news-utils";
import { toAdminBlogStatus } from "@/lib/blog";
import { parseBlogFaq } from "@/lib/blog-faq";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

type BlogPreviewPageProps = {
  params: Promise<{ id: string }>;
};

export default async function BlogPreviewPage({ params }: BlogPreviewPageProps) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") {
    redirect("/login");
  }

  const { id } = await params;
  const [post, sidebarPosts] = await Promise.all([
    getBlogPostByIdForPreview(id),
    getPublishedBlogPosts(),
  ]);

  if (!post) {
    notFound();
  }

  const status = toAdminBlogStatus((post as { status?: string }).status || "DRAFT");
  const isDraft = status !== "PUBLISHED";

  return (
    <>
      <div className="sticky top-0 z-[60] border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-center font-header text-sm text-amber-950">
        {isDraft
          ? "Pré-visualização — este artigo ainda não está publicado"
          : "Pré-visualização — vista de administrador"}
        <span className="mx-2 text-amber-400" aria-hidden>
          ·
        </span>
        <a
          href={`/admin/blogs/${id}`}
          className="underline underline-offset-2 hover:text-amber-800"
        >
          Voltar ao editar
        </a>
      </div>
      <BlogArticle
        post={{ ...(post as NewsPost), faq: parseBlogFaq(post.faq) }}
        sidebarPosts={sidebarPosts}
      />
    </>
  );
}
