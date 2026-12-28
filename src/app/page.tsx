import * as React from "react";
import { MusirocStudio } from "@/components/studio/musiroc-studio";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-[#06040D]" />}>
      <MusirocStudio initialQuery={params.q} />
    </React.Suspense>
  );
}
