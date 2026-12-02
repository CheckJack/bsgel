"use client";

import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { isAllowedShopAiHref } from "@/lib/shop-ai/links";

/** Only known storefront paths are rendered as links; anything else becomes plain text. */
export function ShopAiMarkdown({
  content,
  onNavigate,
}: {
  content: string;
  onNavigate?: () => void;
}) {
  const components: Components = {
    a: ({ href, children }) => {
      if (!isAllowedShopAiHref(href)) return <span>{children}</span>;
      return (
        <Link
          href={href}
          onClick={onNavigate}
          className="font-medium text-[#211f1c] underline decoration-brand-champagne/50 underline-offset-[3px] transition-colors hover:decoration-[#211f1c]"
        >
          {children}
        </Link>
      );
    },
    p: ({ children }) => <p className="my-1.5 first:mt-0 last:mb-0">{children}</p>,
    ul: ({ children }) => <ul className="my-2 space-y-1 pl-4 [&>li]:list-disc">{children}</ul>,
    ol: ({ children }) => <ol className="my-2 space-y-1 pl-4 [&>li]:list-decimal">{children}</ol>,
    li: ({ children }) => <li className="pl-0.5 marker:text-brand-champagne">{children}</li>,
    strong: ({ children }) => <strong className="font-semibold text-[#211f1c]">{children}</strong>,
    h1: ({ children }) => <p className="mb-1 mt-3 font-semibold first:mt-0">{children}</p>,
    h2: ({ children }) => <p className="mb-1 mt-3 font-semibold first:mt-0">{children}</p>,
    h3: ({ children }) => <p className="mb-1 mt-3 font-semibold first:mt-0">{children}</p>,
    code: ({ children }) => (
      <code className="rounded bg-[#f3f0ec] px-1 py-0.5 text-[0.85em]">{children}</code>
    ),
    img: () => null,
  };

  return (
    <div className="text-[14px] leading-relaxed text-[#2b2620]">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
