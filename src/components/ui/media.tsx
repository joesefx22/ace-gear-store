import NextImage from "next/image";

import type { MediaAssetDTO } from "@/lib/core/types";

import { cn } from "@/lib/core/util";

const DEFAULT_SIZES =
  "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw";

type Props = {
  resource: MediaAssetDTO | null | undefined;
  altFallback?: string;
  fill?: boolean;
  width?: number;
  height?: number;
  sizes?: string;
  quality?: number;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
};

export default function Media({
  resource,
  altFallback = "",
  fill = false,
  width,
  height,
  sizes = DEFAULT_SIZES,
  quality = 82,
  priority = false,
  className,
  imgClassName,
}: Props) {
  if (!resource?.url) {
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-surface-studio text-xs text-text-muted",
          className,
        )}
        aria-hidden="true"
      />
    );
  }

  if (resource.mimeType?.includes("video")) {
    return (
      <div className={cn("overflow-hidden", className)}>
        <video
          autoPlay
          loop
          muted
          playsInline
          controls
          className={cn("h-full w-full object-cover", imgClassName)}
          aria-label={resource.alt || altFallback}
        >
          <source src={resource.url} type={resource.mimeType} />
        </video>
      </div>
    );
  }

  return (
    <div className={cn(fill ? "relative overflow-hidden" : "", className)}>
      <NextImage
        src={resource.url}
        alt={resource.alt || altFallback}
        fill={fill}
        width={!fill ? (width ?? resource.width ?? 800) : undefined}
        height={!fill ? (height ?? resource.height ?? 800) : undefined}
        sizes={sizes}
        quality={quality}
        priority={priority}
        loading={priority ? "eager" : "lazy"}
        className={cn("object-cover", imgClassName)}
      />
    </div>
  );
}
