type HeyzineEmbedProps = {
  src: string;
  title?: string;
  className?: string;
};

/**
 * Safe Heyzine flipbook iframe. Caller must pass a URL already validated
 * via normalizeHeyzineEmbedUrl (https://heyzine.com/...).
 */
export function HeyzineEmbed({
  src,
  title = "Heyzine presentation",
  className,
}: HeyzineEmbedProps) {
  return (
    <div className={className ?? "mt-10 w-full"}>
      <iframe
        title={title}
        src={src}
        allowFullScreen
        allow="autoplay; fullscreen; clipboard-write"
        scrolling="no"
        referrerPolicy="no-referrer-when-downgrade"
        className="w-full"
        style={{
          border: "1px solid lightgray",
          width: "100%",
          height: 400,
        }}
      />
    </div>
  );
}
