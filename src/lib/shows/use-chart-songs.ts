"use client";

import { useEffect, useState } from "react";
import type { TopIndiaResponse } from "@/app/api/songs/top-india/route";

export function useChartSongs() {
  const [chart, setChart] = useState<TopIndiaResponse | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    async function update() {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/songs/top-india", { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const result: TopIndiaResponse = await response.json();
        if (result.tracks.length || result.trendingVideos.length) setChart(result);
      } catch {
        // Retain the last chart during a connection outage.
      }
    }
    void update();
    const timer = setInterval(update, 300000);
    document.addEventListener("visibilitychange", update);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return chart;
}
