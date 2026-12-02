"use client";

import { useEffect, useMemo, useState } from "react";
import DOMPurify from "isomorphic-dompurify";
import { parseBlogContent } from "@/lib/blog-product-grid";
import { BlogProductGridCards, type BlogProductSummary } from "@/components/blog/blog-product-grid-cards";
import {
  BlogTrainingGridCards,
  type BlogTrainingSummary,
} from "@/components/blog/blog-training-grid-cards";
import { ensureImgAltInHtml } from "@/lib/html/ensure-img-alt";
import {
  createCitationLinkState,
  ensureCitationLinksInHtml,
} from "@/lib/html/blog-citation-links";

const SANITIZE_OPTIONS = {
  ALLOWED_TAGS: [
    "p",
    "br",
    "strong",
    "em",
    "u",
    "s",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "ul",
    "ol",
    "li",
    "blockquote",
    "a",
    "img",
    "code",
    "pre",
    "hr",
    "div",
    "span",
    "mark",
  ],
  ALLOWED_ATTR: [
    "href",
    "src",
    "alt",
    "class",
    "target",
    "rel",
    "title",
    "aria-label",
  ],
};

type BlogRichContentProps = {
  content: string;
  /** Used when embedded <img> tags have no alt (render-time only; does not rewrite DB). */
  imageAltFallback?: string;
};

function BlogProductGridBlock({
  productIds,
  columns,
}: {
  productIds: string[];
  columns: number;
}) {
  const [products, setProducts] = useState<BlogProductSummary[]>([]);

  const productIdsKey = productIds.join(",");

  useEffect(() => {
    if (productIds.length === 0) {
      setProducts([]);
      return;
    }

    let cancelled = false;

    fetch(`/api/products/by-ids?ids=${encodeURIComponent(productIdsKey)}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!cancelled) {
          setProducts(Array.isArray(data) ? data : []);
        }
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      });

    return () => {
      cancelled = true;
    };
  }, [productIds, productIdsKey]);

  if (products.length === 0) {
    return null;
  }

  return (
    <div className="blog-product-grid-embed my-5 not-prose">
      <BlogProductGridCards products={products} columns={columns} />
    </div>
  );
}

function BlogTrainingGridBlock({
  trainingIds,
  columns,
}: {
  trainingIds: string[];
  columns: number;
}) {
  const [trainings, setTrainings] = useState<BlogTrainingSummary[]>([]);

  const trainingIdsKey = trainingIds.join(",");

  useEffect(() => {
    if (trainingIds.length === 0) {
      setTrainings([]);
      return;
    }

    let cancelled = false;

    fetch(`/api/trainings/by-ids?ids=${encodeURIComponent(trainingIdsKey)}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!cancelled) {
          setTrainings(Array.isArray(data) ? data : []);
        }
      })
      .catch(() => {
        if (!cancelled) setTrainings([]);
      });

    return () => {
      cancelled = true;
    };
  }, [trainingIds, trainingIdsKey]);

  if (trainings.length === 0) {
    return null;
  }

  return (
    <div className="blog-training-grid-embed my-5 not-prose">
      <BlogTrainingGridCards trainings={trainings} columns={columns} />
    </div>
  );
}

export function BlogRichContent({
  content,
  imageAltFallback = "Image",
}: BlogRichContentProps) {
  const parts = useMemo(() => parseBlogContent(content || ""), [content]);

  const htmlChunks = useMemo(() => {
    const citationState = createCitationLinkState();
    return parts.map((part) => {
      if (part.type !== "html" || !part.content.trim()) return null;
      const sanitized = DOMPurify.sanitize(part.content, SANITIZE_OPTIONS);
      const withAlt = ensureImgAltInHtml(sanitized, imageAltFallback);
      return ensureCitationLinksInHtml(withAlt, citationState);
    });
  }, [parts, imageAltFallback]);

  return (
    <>
      {parts.map((part, index) => {
        if (part.type === "html") {
          const html = htmlChunks[index];
          if (!html) return null;
          return (
            <div
              key={`html-${index}`}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        if (part.type === "trainingGrid") {
          return (
            <BlogTrainingGridBlock
              key={`training-grid-${index}-${part.trainingIds.join("-")}`}
              trainingIds={part.trainingIds}
              columns={part.columns}
            />
          );
        }

        return (
          <BlogProductGridBlock
            key={`grid-${index}-${part.productIds.join("-")}`}
            productIds={part.productIds}
            columns={part.columns}
          />
        );
      })}
    </>
  );
}
