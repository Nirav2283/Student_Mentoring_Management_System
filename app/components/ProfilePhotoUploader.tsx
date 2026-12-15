"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Camera,
  Loader2,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
  X,
  Check,
} from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { ProfileAvatar } from "@/app/components/ProfileAvatar";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ACCEPTED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

async function getCroppedImageBlob(
  imageSrc: string,
  pixelCrop: Area
): Promise<Blob> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = imageSrc;
  });

  const targetSize = Math.min(1024, Math.max(1, Math.round(pixelCrop.width)));
  const canvas = document.createElement("canvas");
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context unavailable");
  }

  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    targetSize,
    targetSize
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to create cropped image"));
          return;
        }
        resolve(blob);
      },
      "image/webp",
      0.85
    );
  });
}

async function parseJsonSafe(res: Response): Promise<{ success?: boolean; message?: string; signedUrl?: string | null }> {
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    return {
      success: false,
      message: `Upload request failed (HTTP ${res.status}).`,
    };
  }
  return res.json();
}

interface ProfilePhotoUploaderProps {
  name: string;
  userSid?: string;
  uploadEndpoint?: string;
  title?: string;
  description?: string;
  initialImageUrl?: string | null;
  onPendingFileChange?: (file: File | null) => void;
  onUploaded?: (signedUrl: string | null) => void;
}

export function ProfilePhotoUploader({
  name,
  userSid,
  uploadEndpoint,
  title = "Profile Picture",
  description = "Click to upload or drag & drop a JPEG, PNG, or WebP image (max 5 MB). Automatically cropped & optimized to WebP.",
  initialImageUrl = null,
  onPendingFileChange,
  onUploaded,
}: ProfilePhotoUploaderProps) {
  const resolvedEndpoint =
    uploadEndpoint || (userSid ? `/api/users/${userSid}/profile-image` : undefined);
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(initialImageUrl);
  const [objectPreviewUrl, setObjectPreviewUrl] = useState<string | null>(null);
  const [rawImageSrc, setRawImageSrc] = useState<string | null>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);

  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPreviewUrl(initialImageUrl);
  }, [initialImageUrl]);

  useEffect(() => {
    return () => {
      if (objectPreviewUrl) URL.revokeObjectURL(objectPreviewUrl);
      if (rawImageSrc) URL.revokeObjectURL(rawImageSrc);
    };
  }, [objectPreviewUrl, rawImageSrc]);

  const validateAndOpenCropper = (file: File) => {
    if (!ACCEPTED_TYPES.includes(file.type.toLowerCase())) {
      toast.error("Invalid file type. Please choose a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
      toast.error("Image must be smaller than 5 MB.");
      return;
    }

    if (rawImageSrc) URL.revokeObjectURL(rawImageSrc);
    const url = URL.createObjectURL(file);
    setRawImageSrc(url);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
    setCropModalOpen(true);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) validateAndOpenCropper(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) validateAndOpenCropper(file);
  };

  const onCropComplete = useCallback((_croppedArea: Area, pixels: Area) => {
    setCroppedAreaPixels(pixels);
  }, []);

  const handleConfirmCrop = async () => {
    if (!rawImageSrc || !croppedAreaPixels) return;

    try {
      setBusy(true);
      const croppedBlob = await getCroppedImageBlob(rawImageSrc, croppedAreaPixels);
      const croppedFile = new File([croppedBlob], "avatar.webp", {
        type: "image/webp",
      });

      if (resolvedEndpoint) {
        // Immediate upload for existing user or college logo
        const formData = new FormData();
        formData.append("file", croppedFile);

        const res = await fetch(resolvedEndpoint, {
          method: "POST",
          body: formData,
        });
        const data = await parseJsonSafe(res);
        if (!res.ok || !data.success) {
          toast.error(data.message || "Failed to upload profile photo.");
          return;
        }

        const nextUrl = data.signedUrl || null;
        setPreviewUrl(nextUrl);
        onUploaded?.(nextUrl);
        toast.success("Profile photo updated.");
        router.refresh();
      } else {
        // Deferred upload for newly created user
        if (objectPreviewUrl) URL.revokeObjectURL(objectPreviewUrl);
        const localUrl = URL.createObjectURL(croppedFile);
        setObjectPreviewUrl(localUrl);
        setPreviewUrl(localUrl);
        onPendingFileChange?.(croppedFile);
        toast.success("Photo ready. It will be uploaded when you save.");
      }

      setCropModalOpen(false);
      URL.revokeObjectURL(rawImageSrc);
      setRawImageSrc(null);
    } catch (err) {
      console.error("Crop/upload error:", err);
      toast.error("Unable to process selected image.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!previewUrl) return;

    if (!resolvedEndpoint) {
      if (objectPreviewUrl) URL.revokeObjectURL(objectPreviewUrl);
      setObjectPreviewUrl(null);
      setPreviewUrl(null);
      onPendingFileChange?.(null);
      toast.success("Selected photo cleared.");
      return;
    }

    try {
      setBusy(true);
      const res = await fetch(resolvedEndpoint, {
        method: "DELETE",
      });
      const data = await parseJsonSafe(res);
      if (!res.ok || !data.success) {
        toast.error(data.message || "Failed to remove profile photo.");
        return;
      }
      setPreviewUrl(null);
      onUploaded?.(null);
      toast.success("Profile photo removed.");
      router.refresh();
    } catch {
      toast.error("Failed to remove profile photo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col sm:flex-row sm:items-center gap-5 rounded-xl border-2 border-dashed p-5 transition-colors ${isDragging
            ? "border-primary bg-primary/10"
            : "border-border bg-muted/30 hover:border-primary/50"
          }`}
      >
        <div className="relative flex items-center justify-center shrink-0">
          <ProfileAvatar name={name || "User"} src={previewUrl} size="xl" />
          {busy && (
            <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-white">
              <Loader2 className="size-6 animate-spin" />
            </div>
          )}
        </div>

        <div className="flex-1 space-y-2">
          <div>
            <p className="text-sm font-bold text-foreground">{title}</p>
            <p className="text-xs text-muted-foreground">
              {description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileInputChange}
              className="hidden"
            />

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="gap-1.5"
            >
              {previewUrl ? (
                <>
                  <Camera className="size-3.5" />
                  Replace Photo
                </>
              ) : (
                <>
                  <Upload className="size-3.5" />
                  Upload Photo
                </>
              )}
            </Button>

            {previewUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={handleRemovePhoto}
                className="gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="size-3.5" />
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Crop Modal */}
      {cropModalOpen && rawImageSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  Crop Profile Photo
                </h3>
                <p className="text-xs text-muted-foreground">
                  Drag to reposition and zoom to fit the circular avatar.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setCropModalOpen(false);
                  if (rawImageSrc) URL.revokeObjectURL(rawImageSrc);
                  setRawImageSrc(null);
                }}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="relative h-72 w-full bg-neutral-950">
              <Cropper
                image={rawImageSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
              />
            </div>

            <div className="space-y-4 p-5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))}
                  className="rounded-md border border-border p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <ZoomOut className="size-4" />
                </button>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  aria-label="Zoom level"
                  className="w-full accent-amber-500 cursor-pointer"
                />
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
                  className="rounded-md border border-border p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <ZoomIn className="size-4" />
                </button>
              </div>

              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setCropModalOpen(false);
                    if (rawImageSrc) URL.revokeObjectURL(rawImageSrc);
                    setRawImageSrc(null);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={busy}
                  onClick={handleConfirmCrop}
                  className="gap-1.5"
                >
                  {busy ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Check className="size-4" />
                      Apply Photo
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
