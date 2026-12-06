"use client";

import dynamic from "next/dynamic";

const SpendChart = dynamic(
  () => import("@/components/SpendChart").then((m) => m.SpendChart),
  {
    ssr: false,
    loading: () => <div className="h-64 animate-pulse rounded-xl bg-[var(--chip)]" />,
  },
);

export function SpendChartLazy({
  data,
}: {
  data: { label: string; spent: number; still_to_pay: number }[];
}) {
  return <SpendChart data={data} />;
}
