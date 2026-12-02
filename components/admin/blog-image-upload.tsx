"use client";

import Image from "next/image";
import { Upload, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ImagePreview } from "@/lib/blog-images";
import { useLanguage } from "@/contexts/language-context";

export type { ImagePreview };

interface BlogImageUploadProps {
  title: string;
  description: string;
  image: ImagePreview | null;
  onImageChange: (image: ImagePreview | null) => void;
  /** Optional alt text bound separately (persisted on Blog). */
  altText?: string;
  onAltTextChange?: (alt: string) => void;
  inputId: string;
}

const MAX_FILE_BYTES = 8 * 1024 * 1024;

export function BlogImageUpload({
  title,
  description,
  image,
  onImageChange,
  altText,
  onAltTextChange,
  inputId,
}: BlogImageUploadProps) {
  const { t } = useLanguage();

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      alert("Image is too large. Maximum size is 8 MB.");
      return;
    }

    onImageChange({ url: URL.createObjectURL(file), file });
  };

  const handleImageRemove = () => {
    if (image?.url.startsWith("blob:")) {
      URL.revokeObjectURL(image.url);
    }
    onImageChange(null);
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (!file || !file.type.startsWith("image/")) return;

    if (file.size > MAX_FILE_BYTES) {
      alert("Image is too large. Maximum size is 8 MB.");
      return;
    }

    onImageChange({ url: URL.createObjectURL(file), file });
  };

  return (
    <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
      <CardContent className="space-y-4 p-6">
        <h3 className="text-lg font-semibold text-[#211f1c] dark:text-white">{title}</h3>
        {image ? (
          <div className="relative aspect-video w-full overflow-hidden rounded-lg border-2 border-brand-champagne/25 dark:border-white/10">
            <Image
              src={image.url}
              alt={altText?.trim() || title}
              fill
              className="object-cover"
              unoptimized
            />
            <button
              type="button"
              onClick={handleImageRemove}
              className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-red-500 text-white transition-colors hover:bg-red-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-brand-champagne/30 bg-[#f7f5f2] px-4 py-10 transition-colors hover:border-brand-champagne dark:border-white/15 dark:bg-white/[0.04]"
            onClick={() => document.getElementById(inputId)?.click()}
          >
            <Upload className="mb-2 h-8 w-8 text-brand-champagne dark:text-white/40" />
            <p className="text-center text-sm text-brand-champagne dark:text-white/55">
              {description}
            </p>
          </div>
        )}
        <input
          id={inputId}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImageUpload}
        />
        {onAltTextChange ? (
          <div>
            <label
              htmlFor={`${inputId}-alt`}
              className="mb-1.5 block text-sm font-medium text-[#211f1c] dark:text-white/80"
            >
              {t("admin.blogs.imageAlt")}
            </label>
            <Input
              id={`${inputId}-alt`}
              value={altText || ""}
              onChange={(e) => onAltTextChange(e.target.value)}
              placeholder={t("admin.blogs.imageAltPlaceholder")}
              className="w-full"
            />
            <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
              {t("admin.blogs.imageAltHint")}
            </p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
