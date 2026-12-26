import React, { Suspense } from "react";
import { ActivateClient } from "./ActivateClient";

export const dynamic = "force-dynamic";

export default function ActivatePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-muted/30 p-6 text-sm text-muted-foreground">
          Loading activation portal...
        </div>
      }
    >
      <ActivateClient />
    </Suspense>
  );
}
