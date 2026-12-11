"use client";

import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";

/** Route-level error boundary. Never shows error details (they can contain internals). */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <>
      <PageHeader
        code="500"
        label="Something broke"
        title={<>We hit a problem.</>}
        description="The page couldn't be loaded. This is usually temporary — try again, or come back in a minute."
      />
      <div className="mx-auto max-w-[1360px] px-5 py-14 sm:px-8">
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={reset}
            className="mono border border-blood bg-blood/10 px-4 py-3 text-[11px] tracked text-bone hover:bg-blood/20"
          >
            TRY AGAIN
          </button>
          <Link href="/" className="mono border border-line px-4 py-3 text-[11px] tracked text-bone hover:border-blood">
            HOME
          </Link>
        </div>
      </div>
    </>
  );
}
