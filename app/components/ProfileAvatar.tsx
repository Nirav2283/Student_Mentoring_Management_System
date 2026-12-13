"use client";

import React, { useState } from "react";
import Image from "next/image";
import { cn } from "@/app/lib/utils";

interface ProfileAvatarProps {
  name?: string | null;
  src?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
  fallbackClassName?: string;
}

const SIZE_MAP = {
  xs: { container: "size-7 text-[10px]", px: 28 },
  sm: { container: "size-8 text-[11px]", px: 32 },
  md: { container: "size-10 text-xs", px: 40 },
  lg: { container: "size-16 text-lg", px: 64 },
  xl: { container: "size-20 text-xl", px: 80 },
} as const;

function getInitials(name?: string | null): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function ProfileAvatar({
  name,
  src,
  size = "md",
  className,
  fallbackClassName,
}: ProfileAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const { container, px } = SIZE_MAP[size];
  const showImage = Boolean(src) && !imgError;

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted font-bold text-foreground select-none border border-border/60",
        container,
        className
      )}
    >
      {showImage ? (
        <Image
          src={src!}
          alt={name ? `${name} profile photo` : "Profile photo"}
          width={px}
          height={px}
          unoptimized
          loading="lazy"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className={cn("font-bold tracking-tight", fallbackClassName)}>
          {getInitials(name)}
        </span>
      )}
    </div>
  );
}
