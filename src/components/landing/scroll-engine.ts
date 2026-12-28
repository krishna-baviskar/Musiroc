"use client";

import * as React from "react";

export function clamp(value: number, min = 0, max = 1): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6));
  return t * t * (3 - 2 * t);
}

/**
 * Piecewise linear/smooth mapping from scroll screens `s` to normalized timeline `t`.
 * Flat plateaus slow the visual down while visitors read; steep segments accelerate transitions.
 */
export function sampleCurve(s: number, knots: readonly [number, number][]): number {
  if (knots.length === 0) return 0;
  if (s <= knots[0][0]) return knots[0][1];
  for (let i = 0; i < knots.length - 1; i++) {
    const [s0, v0] = knots[i];
    const [s1, v1] = knots[i + 1];
    if (s <= s1) {
      const local = smoothstep(s0, s1, s);
      return lerp(v0, v1, local);
    }
  }
  return knots[knots.length - 1][1];
}

/**
 * Reversible enter/hold/exit envelope over scroll progress `s`.
 * Returns 0..1 smoothly both when scrolling down and scrolling back up.
 */
export function windowEnvelope(
  s: number,
  inFrom: number,
  inTo: number,
  outFrom: number,
  outTo: number
): number {
  if (s <= inFrom || s >= outTo) return 0;
  if (s < inTo) return smoothstep(inFrom, inTo, s);
  if (s > outFrom) return 1 - smoothstep(outFrom, outTo, s);
  return 1;
}

export interface ScrollState {
  /** Current eased scrollY in pixels */
  y: number;
  /** Target raw scrollY in pixels */
  targetY: number;
  /** Eased scroll position measured in viewport heights (`svh` approx) */
  screens: number;
  /** Eased 0..1 overall document scroll progress */
  progress: number;
  /** Instantaneous velocity in screens/sec */
  velocity: number;
  /** Viewport dimensions */
  vw: number;
  vh: number;
  /** Whether user prefers reduced motion */
  reducedMotion: boolean;
}

export type ScrollSubscriber = (state: ScrollState) => void;

/**
 * Single shared exponential-eased requestAnimationFrame scroll loop for the entire landing page.
 * Ensures zero competing scroll listeners and silky reversible scrubbing in both directions.
 */
export function createScrollEngine() {
  const subscribers = new Set<ScrollSubscriber>();
  let rafId = 0;
  let lastTime = 0;
  let initialized = false;

  const state: ScrollState = {
    y: 0,
    targetY: 0,
    screens: 0,
    progress: 0,
    velocity: 0,
    vw: 1280,
    vh: 800,
    reducedMotion: false,
  };

  let mq: MediaQueryList | null = null;
  const updateMetrics = () => {
    state.vw = window.innerWidth || 1280;
    state.vh = window.innerHeight || 800;
    state.targetY = window.scrollY || window.pageYOffset || 0;
  };

  const notifyAll = () => {
    for (const fn of subscribers) {
      fn(state);
    }
  };

  const tick = (now: number) => {
    const dt = lastTime > 0 ? Math.min(64, Math.max(4, now - lastTime)) : 16.67;
    lastTime = now;

    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - (window.innerHeight || 800)
    );
    state.targetY = window.scrollY || window.pageYOffset || 0;

    const prevY = state.y;
    if (state.reducedMotion) {
      state.y = state.targetY;
    } else {
      const alpha = 1 - Math.exp(-dt / 120);
      state.y += (state.targetY - state.y) * alpha;
      if (Math.abs(state.targetY - state.y) < 0.08) {
        state.y = state.targetY;
      }
    }

    const vh = Math.max(1, state.vh);
    state.screens = state.y / vh;
    state.progress = clamp(state.y / maxScroll, 0, 1);
    state.velocity = ((state.y - prevY) / vh) * (1000 / dt);

    notifyAll();
    rafId = window.requestAnimationFrame(tick);
  };

  const onReducedMotionChange = (e: MediaQueryListEvent) => {
    state.reducedMotion = e.matches;
  };

  const start = () => {
    if (initialized || typeof window === "undefined") return;
    initialized = true;
    mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    state.reducedMotion = mq.matches;
    mq.addEventListener("change", onReducedMotionChange);
    updateMetrics();
    state.y = state.targetY;
    state.screens = state.y / Math.max(1, state.vh);
    window.addEventListener("resize", updateMetrics, { passive: true });
    lastTime = 0;
    rafId = window.requestAnimationFrame(tick);
  };

  const stop = () => {
    if (!initialized) return;
    initialized = false;
    window.cancelAnimationFrame(rafId);
    window.removeEventListener("resize", updateMetrics);
    mq?.removeEventListener("change", onReducedMotionChange);
    mq = null;
    subscribers.clear();
  };

  return {
    subscribe(fn: ScrollSubscriber) {
      start();
      subscribers.add(fn);
      fn(state);
      return () => {
        subscribers.delete(fn);
        if (subscribers.size === 0) {
          stop();
        }
      };
    },
    getState: () => state,
  };
}

/**
 * Helper to compute normalized 0..1 progress of an element moving through the viewport.
 * Returns 0 when element's top enters bottom of viewport (or hits sticky start),
 * and 1 when scrolled through its full scrollable height.
 */
export function getStickySectionProgress(
  el: HTMLElement | null,
  vh: number
): number {
  if (!el) return 0;
  const rect = el.getBoundingClientRect();
  const scrollable = Math.max(1, rect.height - vh);
  return clamp(-rect.top / scrollable, 0, 1);
}

/**
 * Progress of a normal element entering from the bottom of the viewport to leaving top.
 */
export function getViewportPassProgress(
  el: HTMLElement | null,
  vh: number
): number {
  if (!el) return 0;
  const rect = el.getBoundingClientRect();
  const total = Math.max(1, vh + rect.height);
  return clamp((vh - rect.top) / total, 0, 1);
}

/**
 * React hook returning whether user prefers reduced motion.
 */
export function useReducedMotionPref(): boolean {
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}
