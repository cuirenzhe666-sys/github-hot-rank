import { Suspense } from "react";
import { DashboardClient } from "@/components/dashboard-client";
import { RepoCardSkeletonGrid } from "@/components/repo-card-skeleton";

export const dynamic = "force-dynamic";

function DashboardFallback() {
  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6">
      <div className="h-14 animate-pulse rounded-xl bg-[#161b22]" />
      <div className="h-24 animate-pulse rounded-xl bg-[#161b22]" />
      <RepoCardSkeletonGrid count={9} />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <DashboardClient />
    </Suspense>
  );
}
