"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function EmailInboxError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[420px] rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div className="size-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-3 ring-1 ring-rose-100">
        <AlertCircle className="size-6" />
      </div>
      <h2 className="text-base font-bold text-slate-900">
        Couldn’t load your inbox
      </h2>
      <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-sm">
        The database connection timed out. This is usually temporary—click below
        to reconnect.
      </p>
      <Button
        onClick={() => reset()}
        className="mt-4 gap-2 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white px-5"
      >
        <RefreshCw className="size-3.5" />
        Try Again
      </Button>
    </div>
  );
}