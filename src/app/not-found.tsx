import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";

export default function NotFound() {
  return (
    <>
      <PageHeader
        code="404"
        label="Not found"
        title={<>Signal lost.</>}
        description="That page, member or competition doesn't exist — or it isn't public. Check the link, or head back to the roster."
      />
      <div className="mx-auto max-w-[1360px] px-5 py-14 sm:px-8">
        <div className="flex flex-wrap gap-3">
          <Link href="/" className="mono border border-line px-4 py-3 text-[11px] tracked text-bone hover:border-blood">
            HOME
          </Link>
          <Link href="/members" className="mono border border-line px-4 py-3 text-[11px] tracked text-bone hover:border-blood">
            MEMBERS
          </Link>
          <Link href="/competitions" className="mono border border-line px-4 py-3 text-[11px] tracked text-bone hover:border-blood">
            COMPETITIONS
          </Link>
        </div>
      </div>
    </>
  );
}
