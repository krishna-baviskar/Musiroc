"use client";

import * as React from "react";
import { ArrowRight, Play, Search } from "lucide-react";
import { HeroSculptureCanvas } from "./hero-sculpture-canvas";
import { clamp, lerp, smoothstep, windowEnvelope } from "./scroll-engine";

interface AudioTunnelPortalProps {
  /** Normalized 0..1 progress through this sticky portal section */
  progress: number;
  reducedMotion: boolean;
  explorerPoster: string;
  explorerVideo: string;
  tunnelPoster: string;
  tunnelVideo: string;
  onLaunchSearch: () => void;
  onQuickPlay: (query: string) => void;
}

export function AudioTunnelPortal({
  progress,
  reducedMotion,
  explorerPoster,
  explorerVideo,
  tunnelPoster,
  tunnelVideo,
  onLaunchSearch,
  onQuickPlay,
}: AudioTunnelPortalProps) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const progressRef = React.useRef(progress);
  const reducedRef = React.useRef(reducedMotion);

  progressRef.current = progress;
  reducedRef.current = reducedMotion;

  // Frame-by-frame scroll-driven 3D wireframe lattice frequency tunnel
  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let rafId = 0;
    let width = 1280;
    let height = 720;
    let dpr = 1;
    const t0 = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(300, Math.round(rect.width));
      height = Math.max(240, Math.round(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const SIDES = 10;
    const RINGS = 18;

    const render = (now: number) => {
      const p = progressRef.current;
      const ambient = reducedRef.current ? 0 : (now - t0) * 0.001;
      const tunnelAlpha = smoothstep(0.18, 0.42, p);
      ctx.clearRect(0, 0, width, height);

      if (tunnelAlpha > 0.01) {
        const cx = width * 0.5;
        const cy = height * 0.5;
        const baseR = Math.max(width, height) * 0.62;
        const travel = p * 9.5 + ambient * 0.35;

        // Color shifts smoothly from cyan/emerald metal -> cobalt -> crimson/pink prism
        const prismShift = smoothstep(0.45, 0.85, p);
        const rCol = Math.round(lerp(0, 255, prismShift));
        const gCol = Math.round(lerp(225, 58, prismShift));
        const bCol = Math.round(lerp(215, 165, prismShift));

        // Central radial prism bloom
        const bloom = ctx.createRadialGradient(cx, cy, 4, cx, cy, baseR * 0.55);
        bloom.addColorStop(
          0,
          `rgba(${Math.round(lerp(130, 255, prismShift))},${Math.round(
            lerp(255, 120, prismShift)
          )},${Math.round(lerp(245, 225, prismShift))},${0.38 * tunnelAlpha})`
        );
        bloom.addColorStop(
          0.35,
          `rgba(${rCol},${gCol},${bCol},${0.16 * tunnelAlpha})`
        );
        bloom.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = bloom;
        ctx.fillRect(0, 0, width, height);

        const prevRing: { x: number; y: number }[][] = [];

        for (let ri = 0; ri < RINGS; ri++) {
          const depthRaw = ((ri - (travel % 1)) / RINGS + 1) % 1;
          const depth = Math.max(0.03, depthRaw);
          const persp = 1 / (depth * 2.8 + 0.14);
          const ringR = baseR * persp * 0.24;
          const rot = depthRaw * 0.55 + p * 1.45 + ri * 0.08;
          const alpha =
            clamp(Math.sin(depthRaw * Math.PI) * 1.15, 0, 1) * tunnelAlpha * 0.85;

          const pts: { x: number; y: number }[] = [];
          for (let s = 0; s < SIDES; s++) {
            const ang = (s / SIDES) * Math.PI * 2 + rot;
            const eq =
              1 +
              Math.sin(ang * 3 + ambient * 2.2 + ri * 0.7) * 0.06 +
              Math.cos(ang * 2 - p * 8) * 0.04;
            pts.push({
              x: cx + Math.cos(ang) * ringR * eq,
              y: cy + Math.sin(ang) * ringR * eq,
            });
          }

          // Ring polygon
          ctx.beginPath();
          pts.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.closePath();
          ctx.strokeStyle =
            ri % 3 === 0
              ? `rgba(255,255,255,${alpha * 0.72})`
              : `rgba(${rCol},${gCol},${bCol},${alpha})`;
          ctx.lineWidth = Math.max(0.8, (1 - depthRaw) * 2.2);
          ctx.stroke();

          // Audio frequency tick shards along vertices
          for (let s = 0; s < SIDES; s++) {
            const pt = pts[s];
            const shardLen = (1 - depthRaw) * (8 + ((s * 17 + ri * 13) % 18));
            const outX = pt.x - cx;
            const outY = pt.y - cy;
            const outD = Math.hypot(outX, outY) || 1;
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y);
            ctx.lineTo(
              pt.x - (outX / outD) * shardLen * 0.45,
              pt.y - (outY / outD) * shardLen * 0.45
            );
            ctx.strokeStyle = `rgba(200,255,255,${alpha * 0.6})`;
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }

          prevRing.push(pts);
        }

        // Longitudinal lattice rails connecting adjacent rings sorted by radius
        prevRing.sort((a, b) => {
          const da = Math.hypot(a[0].x - cx, a[0].y - cy);
          const db = Math.hypot(b[0].x - cx, b[0].y - cy);
          return da - db;
        });

        for (let i = 0; i < prevRing.length - 1; i++) {
          const a = prevRing[i];
          const b = prevRing[i + 1];
          for (let s = 0; s < SIDES; s += 1) {
            ctx.beginPath();
            ctx.moveTo(a[s].x, a[s].y);
            ctx.lineTo(b[s].x, b[s].y);
            ctx.strokeStyle = `rgba(${rCol},${gCol},${bCol},${0.26 * tunnelAlpha})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }

      if (!reducedRef.current) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // Phase 1: tilted monitor straightens and expands full viewport
  const expandT = smoothstep(0.0, 0.24, progress);
  const frameScale = reducedMotion ? 1 : lerp(0.86, 1, expandT);
  const frameRotate = reducedMotion ? 0 : lerp(-4.2, 0, expandT);
  const frameRadius = reducedMotion ? 0 : Math.round(lerp(34, 0, expandT));

  // Crossfade Explorer -> Prismatic Tunnel
  const explorerOpacity = 1 - smoothstep(0.24, 0.48, progress);
  const explorerScale = reducedMotion ? 1 : lerp(1, 1.38, smoothstep(0.12, 0.48, progress));
  const tunnelOpacity = smoothstep(0.22, 0.46, progress);
  const tunnelScale = reducedMotion ? 1 : lerp(0.92, 1.18, smoothstep(0.22, 0.9, progress));

  // Kinetic edge-to-edge typography windows (opening overlay fades smoothly into existing scroll beats)
  const introAlpha = 1 - smoothstep(0.05, 0.16, progress);
  const line1Alpha = windowEnvelope(progress, 0.08, 0.18, 0.34, 0.46);
  const finaleAlpha = smoothstep(0.54, 0.72, progress);
  const finaleY = reducedMotion ? 0 : lerp(36, 0, finaleAlpha);

  return (
    <div className="relative h-[250svh] sm:h-[280svh] bg-[#F0F2F7]">
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden flex items-center justify-center">
        <div
          className="relative w-full h-full overflow-hidden bg-[#000000] will-change-transform origin-center"
          style={{
            transform: `scale(${frameScale}) rotate(${frameRotate}deg)`,
            borderRadius: `${frameRadius}px`,
            boxShadow: frameRadius > 2 ? "0 40px 120px rgba(0,0,0,0.45)" : "none",
          }}
        >
          {/* Layer A: Floating futuristic music explorer over cobalt soundwave horizon */}
          <div
            className="absolute inset-0 will-change-transform"
            style={{
              opacity: explorerOpacity,
              transform: `scale(${explorerScale})`,
            }}
          >
            {!reducedMotion ? (
              <video
                src={explorerVideo}
                poster={explorerPoster}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                className="w-full h-full object-cover"
                aria-hidden="true"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={explorerPoster}
                alt="Music explorer floating above cobalt soundwave horizon"
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/35" />
          </div>

          {/* Floating glossy 3D music sculptures orbiting the outer portal frame (keep center orb clear) */}
          <div
            className="absolute inset-0 pointer-events-none will-change-transform"
            style={{
              opacity: explorerOpacity * 0.92,
              transform: `scale(${reducedMotion ? 1 : lerp(1, 1.24, smoothstep(0.06, 0.44, progress))})`,
            }}
          >
            <HeroSculptureCanvas
              variant="portal"
              scrollProgress={progress}
              audioActive={false}
              reducedMotion={reducedMotion}
            />
          </div>

          {/* Layer B: Prismatic geometric wireframe acoustic tunnel video core */}
          <div
            className="absolute inset-0 will-change-transform"
            style={{
              opacity: tunnelOpacity * 0.72,
              transform: `scale(${tunnelScale})`,
            }}
          >
            {!reducedMotion ? (
              <video
                src={tunnelVideo}
                poster={tunnelPoster}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                className="w-full h-full object-cover"
                aria-hidden="true"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={tunnelPoster}
                alt="Prismatic acoustic frequency tunnel"
                className="w-full h-full object-cover"
              />
            )}
          </div>

          {/* Layer C: Real-time 60fps scroll-driven 3D wireframe lattice */}
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          />

          {/* Subtle chromatic lens vignette */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "radial-gradient(circle at 50% 50%, transparent 32%, rgba(0,0,0,0.72) 100%)",
            }}
          />

          {/* Opening overlay on tilted explorer frame — fades smoothly before scroll beats start */}
          <div
            className="absolute inset-0 pointer-events-none px-6 sm:px-12 lg:px-16"
            style={{
              opacity: introAlpha,
              transform: `translateY(${reducedMotion ? 0 : -smoothstep(0.04, 0.16, progress) * 18}px)`,
            }}
          >
            {/* Desktop left/right editorial copy flanking the center explorer orb */}
            <div className="hidden md:flex h-full items-center justify-between gap-8 drop-shadow-[0_4px_20px_rgba(0,0,0,0.92)]">
              <div className="max-w-xs space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur-md border border-white/15 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#C8FF00]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C8FF00]" />
                  Audio Dimension
                </div>
                <h2 className="font-[family-name:var(--font-display)] text-3xl lg:text-4xl font-extrabold tracking-[-0.03em] leading-[1.04] text-white">
                  Every track is a universe.
                </h2>
              </div>

              <div className="max-w-[260px] text-right space-y-2">
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#7CEEFF]">
                  Beyond Just Lyrics
                </p>
                <p className="text-sm leading-relaxed text-white/75">
                  Official music video, live Hinglish decodes, rhyme arcs, and story cards inside
                  one continuous stage.
                </p>
                <p className="pt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-white/50">
                  Scroll to dive in ↓
                </p>
              </div>
            </div>

            {/* Mobile clean bottom caption above horizon arc */}
            <div className="md:hidden h-full flex flex-col justify-end pb-10 px-2 text-center">
              <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[#C8FF00] mb-2">
                Audio Dimension
              </div>
              <h2 className="font-[family-name:var(--font-display)] text-lg font-extrabold tracking-[-0.03em] text-white">
                Every track is a universe.
              </h2>
              <p className="mt-1 text-[11px] text-white/70">
                Scroll to dive into lyrics, video &amp; bar decodes.
              </p>
            </div>
          </div>

          {/* Mid-dive statement */}
          <div
            className="absolute inset-0 flex items-center justify-center px-5 text-center pointer-events-none"
            style={{
              opacity: line1Alpha,
              transform: `translateY(${(1 - line1Alpha) * 20}px)`,
            }}
          >
            <div>
              <div className="inline-flex rounded-full bg-black/55 backdrop-blur-md border border-white/15 px-3 py-0.5 sm:px-3.5 sm:py-1 font-mono text-[9px] sm:text-[10.5px] uppercase tracking-[0.18em] sm:tracking-[0.24em] text-[#7CEEFF] mb-3 sm:mb-4">
                Enter The Audio Dimension
              </div>
              <h2 className="font-[family-name:var(--font-display)] text-[clamp(1.65rem,6.8vw,6.2rem)] font-extrabold leading-[0.95] tracking-[-0.04em] text-white drop-shadow-[0_10px_40px_rgba(0,0,0,0.85)]">
                Step inside
                <br />
                every beat.
              </h2>
            </div>
          </div>

          {/* Finale kinetic landing: giant edge-to-edge typography + real Studio search trigger */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center px-4 sm:px-10 text-center"
            style={{
              opacity: finaleAlpha,
              transform: `translateY(${finaleY}px)`,
              pointerEvents: finaleAlpha > 0.35 ? "auto" : "none",
            }}
          >
            <div className="max-w-5xl w-full">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-white/25 bg-black/45 backdrop-blur-md px-3 sm:px-4 py-1 sm:py-1.5 font-mono text-[8.5px] sm:text-[10.5px] uppercase tracking-[0.13em] sm:tracking-[0.2em] text-[#C8FF00] mb-3.5 sm:mb-5">
                Full Song · Synced Lyrics · Hinglish Decode
              </div>

              <h2 className="font-[family-name:var(--font-display)] text-[clamp(1.85rem,7.2vw,6.8rem)] font-extrabold tracking-[-0.045em] leading-[0.92] text-white">
                <span
                  className="inline-block"
                  style={{
                    transform: reducedMotion
                      ? undefined
                      : `translateX(${lerp(-40, 0, finaleAlpha)}px)`,
                  }}
                >
                  DROP A SONG.
                </span>
                <br />
                <span
                  className="inline-block text-transparent bg-clip-text bg-gradient-to-r from-[#C8FF00] via-[#00F0FF] to-[#FF2E93]"
                  style={{
                    transform: reducedMotion
                      ? undefined
                      : `translateX(${lerp(40, 0, finaleAlpha)}px)`,
                  }}
                >
                  DECODE IT.
                </span>
              </h2>

              <p className="mt-3 sm:mt-5 max-w-xl mx-auto text-xs sm:text-base text-white/75 leading-relaxed">
                Search any track — Bollywood, Desi Hip-Hop, Punjabi, or global rap. Official video,
                frame-tight synced lyrics, AI Hinglish breakdowns, and story cards ready in one tap.
              </p>

              <div className="mt-5 sm:mt-8 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={onLaunchSearch}
                  className="h-10 sm:h-14 px-5 sm:px-8 rounded-full bg-white hover:bg-[#C8FF00] text-[#0A0B0F] font-extrabold text-xs sm:text-base inline-flex items-center gap-2 sm:gap-2.5 transition-all cursor-pointer active:scale-95 shadow-[0_18px_60px_rgba(0,0,0,0.5)]"
                >
                  <Search className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
                  Search Any Song
                  <ArrowRight className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => onQuickPlay("Big Dawgs Hanumankind")}
                  className="h-10 sm:h-14 px-4 sm:px-6 rounded-full border border-white/30 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer active:scale-95"
                >
                  <Play className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-current text-[#C8FF00]" />
                  Play Big Dawgs
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
