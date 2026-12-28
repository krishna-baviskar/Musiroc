"use client";

import * as React from "react";
import { ExternalLink, VideoOff } from "lucide-react";
import { cn } from "@/lib/utils";

export interface YouTubePlayerController {
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
  setMuted: (muted: boolean) => void;
  setVolume: (volume: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  loadVideoById: (videoId: string) => void;
}

export interface YouTubePlayerErrorInfo {
  code: number;
  message: string;
  videoId: string;
  watchUrl: string;
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo?: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  mute: () => void;
  unMute: () => void;
  setVolume: (vol: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  loadVideoById: (videoId: string) => void;
  setSize?: (width: number, height: number) => void;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      videoId: string;
      width?: number | string;
      height?: number | string;
      playerVars?: Record<string, number | string>;
      events?: {
        onAutoplayBlocked?: () => void;
        onReady?: (e: { target: YTPlayerInstance }) => void;
        onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
        onError?: (e: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

export function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Window unavailable"));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        ytApiPromise = null;
        reject(new Error("YouTube API loaded without Player"));
      }
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (existing) {
      existing.addEventListener(
        "error",
        () => {
          ytApiPromise = null;
          reject(new Error("Failed to load YouTube IFrame API"));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      ytApiPromise = null;
      reject(new Error("Failed to load YouTube IFrame API"));
    };
    document.head.appendChild(script);
  });

  return ytApiPromise;
}

function mapYouTubeErrorMessage(code: number): string {
  switch (code) {
    case 101:
    case 150:
      return "Embedding is restricted by the video owner.";
    case 100:
      return "This video is unavailable, deleted, or private.";
    case 2:
      return "Invalid YouTube video parameter.";
    case 5:
      return "This video cannot be played in the embedded HTML5 player.";
    default:
      return "This video could not be played here.";
  }
}

function buildWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}

interface YouTubeAudioEngineProps {
  videoId: string;
  fallbackVideoIds?: string[];
  isMuted: boolean;
  volume?: number;
  autoPlay?: boolean;
  className?: string;
  ariaLabel?: string;
  onReady: (controller: YouTubePlayerController, durationSec: number) => void;
  onAutoplayBlocked?: () => void;
  onPlayStateChange: (playing: boolean) => void;
  onBufferingChange?: (buffering: boolean) => void;
  onTimeUpdate: (currentSec: number, durationSec: number) => void;
  onActiveVideoChange?: (activeVideoId: string) => void;
  onVideoError?: (error: YouTubePlayerErrorInfo) => void;
  onEnded?: () => void;
  onErrorFallback: () => void;
}

export function YouTubeAudioEngine({
  videoId,
  fallbackVideoIds = [],
  isMuted,
  volume = 80,
  autoPlay = true,
  className,
  ariaLabel = "Official YouTube music video player",
  onReady,
  onAutoplayBlocked,
  onPlayStateChange,
  onBufferingChange,
  onTimeUpdate,
  onActiveVideoChange,
  onVideoError,
  onEnded,
  onErrorFallback,
}: YouTubeAudioEngineProps) {
  const hostRef = React.useRef<HTMLDivElement | null>(null);
  const playerRef = React.useRef<YTPlayerInstance | null>(null);
  const ytNamespaceRef = React.useRef<YTNamespace | null>(null);
  const pollTimerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const pauseVerifyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const isReadyRef = React.useRef(false);
  const initialVideoIdRef = React.useRef(videoId);
  const activeVideoIdRef = React.useRef(videoId);
  const fallbackIndexRef = React.useRef(0);
  const desiredPlayingRef = React.useRef(autoPlay);
  const pendingSeekRef = React.useRef<{
    targetSec: number;
    untilMs: number;
    preservePause: boolean;
  } | null>(null);

  const volumeRef = React.useRef(volume);
  const isMutedRef = React.useRef(isMuted);
  const autoPlayRef = React.useRef(autoPlay);
  volumeRef.current = volume;
  isMutedRef.current = isMuted;
  autoPlayRef.current = autoPlay;

  const callbacksRef = React.useRef({
    onReady,
    onAutoplayBlocked,
    onPlayStateChange,
    onBufferingChange,
    onTimeUpdate,
    onActiveVideoChange,
    onVideoError,
    onEnded,
    onErrorFallback,
    fallbackVideoIds,
  });
  callbacksRef.current = {
    onReady,
    onAutoplayBlocked,
    onPlayStateChange,
    onBufferingChange,
    onTimeUpdate,
    onActiveVideoChange,
    onVideoError,
    onEnded,
    onErrorFallback,
    fallbackVideoIds,
  };

  const stopPolling = React.useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const syncIframeFill = React.useCallback((host: HTMLDivElement | null, label?: string) => {
    if (!host) return;
    const iframeEl = host.querySelector("iframe");
    if (!iframeEl) return;
    iframeEl.style.width = "100%";
    iframeEl.style.height = "100%";
    iframeEl.style.minWidth = "100%";
    iframeEl.style.minHeight = "100%";
    iframeEl.style.display = "block";
    iframeEl.style.position = "absolute";
    iframeEl.style.inset = "0";
    iframeEl.style.border = "0";
    if (label) {
      iframeEl.setAttribute("title", label);
    }
  }, []);

  const readTimeAndEmit = React.useCallback((target?: YTPlayerInstance | null) => {
    const p = target ?? playerRef.current;
    if (!p) return;
    try {
      const rawT = p.getCurrentTime() || 0;
      const d = p.getDuration() || 0;
      const pending = pendingSeekRef.current;
      if (pending) {
        if (Date.now() < pending.untilMs && Math.abs(rawT - pending.targetSec) > 1.2) {
          callbacksRef.current.onTimeUpdate(pending.targetSec, d);
          return;
        }
        if (Date.now() >= pending.untilMs || Math.abs(rawT - pending.targetSec) <= 1.2) {
          pendingSeekRef.current = null;
        }
      }
      callbacksRef.current.onTimeUpdate(rawT, d);
    } catch {
      // Ignore reads on unmounted/unavailable player
    }
  }, []);

  const startPolling = React.useCallback(
    (target?: YTPlayerInstance | null) => {
      if (pollTimerRef.current) return;
      pollTimerRef.current = setInterval(() => {
        const p = target ?? playerRef.current;
        if (!p) {
          stopPolling();
          return;
        }
        const YT = ytNamespaceRef.current;
        try {
          if (YT && p.getPlayerState() !== YT.PlayerState.PLAYING) {
            stopPolling();
            return;
          }
        } catch {
          stopPolling();
          return;
        }
        readTimeAndEmit(p);
      }, 150);
    },
    [readTimeAndEmit, stopPolling]
  );

  // Mount a single persistent YT.Player instance for the lifetime of this component.
  React.useEffect(() => {
    let cancelled = false;
    const hostNode = hostRef.current;

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !hostRef.current || !hostRef.current.isConnected) return;
        ytNamespaceRef.current = YT;

        hostRef.current.innerHTML = "";
        const mountEl = document.createElement("div");
        hostRef.current.appendChild(mountEl);

        const player = new YT.Player(mountEl, {
          videoId: initialVideoIdRef.current,
          width: "100%",
          height: "100%",
          playerVars: {
            autoplay: autoPlayRef.current ? 1 : 0,
            controls: 1,
            enablejsapi: 1,
            fs: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              if (cancelled || !hostRef.current?.isConnected) {
                try {
                  e.target.mute();
                  e.target.pauseVideo();
                } catch {
                  // Ignore late onReady after unmount
                }
                return;
              }

              isReadyRef.current = true;
              syncIframeFill(hostRef.current, ariaLabel);
              const iframeEl = hostRef.current.querySelector("iframe");
              if (iframeEl) {
                iframeEl.setAttribute(
                  "allow",
                  "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; web-share"
                );
                iframeEl.setAttribute("allowfullscreen", "true");
              }
              const readyRect = hostRef.current.getBoundingClientRect();
              if (readyRect.width >= 200 && readyRect.height >= 200) {
                try {
                  e.target.setSize?.(Math.round(readyRect.width), Math.round(readyRect.height));
                } catch {
                  // Ignore
                }
              }

              try {
                const clampedVol = Math.max(0, Math.min(100, Math.round(volumeRef.current)));
                e.target.setVolume(clampedVol);
                if (isMutedRef.current) e.target.mute();
                else e.target.unMute();
              } catch {
                // Ignore
              }

              // If song changed while the iframe API was still initializing, load the latest ID now.
              if (activeVideoIdRef.current !== initialVideoIdRef.current) {
                try {
                  e.target.loadVideoById(activeVideoIdRef.current);
                  callbacksRef.current.onActiveVideoChange?.(activeVideoIdRef.current);
                } catch {
                  // Ignore
                }
              }

              const dur = (() => {
                try {
                  return e.target.getDuration() || 0;
                } catch {
                  return 0;
                }
              })();

              const controller: YouTubePlayerController = {
                play: () => {
                  if (cancelled) return;
                  desiredPlayingRef.current = true;
                  if (pendingSeekRef.current) {
                    pendingSeekRef.current.preservePause = false;
                  }
                  try {
                    e.target.playVideo();
                  } catch {
                    // Ignore
                  }
                },
                pause: () => {
                  if (cancelled) return;
                  desiredPlayingRef.current = false;
                  stopPolling();
                  try {
                    e.target.pauseVideo();
                  } catch {
                    // Ignore
                  }
                },
                seekTo: (sec: number) => {
                  if (cancelled) return;
                  const safeSec = Math.max(0, Number.isFinite(sec) ? sec : 0);
                  const preservePause = !desiredPlayingRef.current;
                  pendingSeekRef.current = {
                    targetSec: safeSec,
                    untilMs: Date.now() + 850,
                    preservePause,
                  };
                  try {
                    e.target.seekTo(safeSec, true);
                    const d = e.target.getDuration() || 0;
                    callbacksRef.current.onTimeUpdate(safeSec, d);
                  } catch {
                    // Ignore
                  }
                  if (preservePause) {
                    if (pauseVerifyTimerRef.current) clearTimeout(pauseVerifyTimerRef.current);
                    pauseVerifyTimerRef.current = setTimeout(() => {
                      pauseVerifyTimerRef.current = null;
                      try {
                        if (
                          !cancelled &&
                          !desiredPlayingRef.current &&
                          playerRef.current?.getPlayerState() === YT.PlayerState.PLAYING
                        ) {
                          playerRef.current.pauseVideo();
                        }
                      } catch {
                        // Ignore
                      }
                    }, 140);
                  }
                },
                setMuted: (m: boolean) => {
                  if (cancelled) return;
                  try {
                    if (m) e.target.mute();
                    else e.target.unMute();
                  } catch {
                    // Ignore
                  }
                },
                setVolume: (vol: number) => {
                  if (cancelled) return;
                  const clamped = Math.max(0, Math.min(100, Math.round(vol)));
                  try {
                    e.target.setVolume(clamped);
                    if (clamped > 0 && !isMutedRef.current) {
                      e.target.unMute();
                    }
                  } catch {
                    // Ignore
                  }
                },
                getCurrentTime: () => {
                  try {
                    return e.target.getCurrentTime() || 0;
                  } catch {
                    return 0;
                  }
                },
                getDuration: () => {
                  try {
                    return e.target.getDuration() || 0;
                  } catch {
                    return 0;
                  }
                },
                getPlayerState: () => {
                  try {
                    return e.target.getPlayerState();
                  } catch {
                    return YT.PlayerState.UNSTARTED;
                  }
                },
                loadVideoById: (nextId: string) => {
                  if (cancelled || !nextId) return;
                  desiredPlayingRef.current = true;
                  fallbackIndexRef.current = 0;
                  activeVideoIdRef.current = nextId;
                  pendingSeekRef.current = null;
                  stopPolling();
                  callbacksRef.current.onBufferingChange?.(true);
                  callbacksRef.current.onActiveVideoChange?.(nextId);
                  try {
                    e.target.loadVideoById(nextId);
                  } catch {
                    // Ignore
                  }
                },
              };

              desiredPlayingRef.current = autoPlayRef.current;
              callbacksRef.current.onReady(controller, dur);
              if (autoPlayRef.current && desiredPlayingRef.current) {
                try {
                  e.target.playVideo();
                } catch {
                  // Ignore
                }
              }
            },
            onAutoplayBlocked: () => {
              if (cancelled || !desiredPlayingRef.current) return;
              desiredPlayingRef.current = false;
              callbacksRef.current.onBufferingChange?.(false);
              callbacksRef.current.onPlayStateChange(false);
              callbacksRef.current.onAutoplayBlocked?.();
            },
            onStateChange: (e) => {
              if (cancelled) return;

              // If user sought while paused and YouTube briefly entered PLAYING, keep it paused.
              if (
                e.data === YT.PlayerState.PLAYING &&
                pendingSeekRef.current?.preservePause &&
                Date.now() < pendingSeekRef.current.untilMs
              ) {
                try {
                  e.target.pauseVideo();
                } catch {
                  // Ignore
                }
                stopPolling();
                callbacksRef.current.onBufferingChange?.(false);
                callbacksRef.current.onPlayStateChange(false);
                return;
              }

              if (e.data === YT.PlayerState.PLAYING) {
                desiredPlayingRef.current = true;
                callbacksRef.current.onBufferingChange?.(false);
                callbacksRef.current.onPlayStateChange(true);
                readTimeAndEmit(e.target);
                startPolling(e.target);
                return;
              }

              if (e.data === YT.PlayerState.BUFFERING) {
                // Stop polling while buffering so lyrics never drift ahead independently.
                stopPolling();
                callbacksRef.current.onBufferingChange?.(true);
                readTimeAndEmit(e.target);
                return;
              }

              if (e.data === YT.PlayerState.PAUSED) {
                desiredPlayingRef.current = false;
                stopPolling();
                callbacksRef.current.onBufferingChange?.(false);
                callbacksRef.current.onPlayStateChange(false);
                readTimeAndEmit(e.target);
                return;
              }

              if (e.data === YT.PlayerState.ENDED) {
                desiredPlayingRef.current = false;
                stopPolling();
                callbacksRef.current.onBufferingChange?.(false);
                callbacksRef.current.onPlayStateChange(false);
                readTimeAndEmit(e.target);
                callbacksRef.current.onEnded?.();
                return;
              }

              // UNSTARTED / CUED
              stopPolling();
              callbacksRef.current.onBufferingChange?.(false);
              callbacksRef.current.onPlayStateChange(false);
            },
            onError: (e) => {
              if (cancelled) return;
              stopPolling();
              callbacksRef.current.onBufferingChange?.(false);
              callbacksRef.current.onPlayStateChange(false);

              const nextFallback =
                callbacksRef.current.fallbackVideoIds[fallbackIndexRef.current];
              if (nextFallback && playerRef.current) {
                fallbackIndexRef.current += 1;
                activeVideoIdRef.current = nextFallback;
                pendingSeekRef.current = null;
                callbacksRef.current.onActiveVideoChange?.(nextFallback);
                callbacksRef.current.onBufferingChange?.(true);
                try {
                  playerRef.current.loadVideoById(nextFallback);
                  return;
                } catch {
                  // Fall through to structured error fallback
                }
              }

              const failedId = activeVideoIdRef.current || initialVideoIdRef.current;
              callbacksRef.current.onVideoError?.({
                code: e.data,
                message: mapYouTubeErrorMessage(e.data),
                videoId: failedId,
                watchUrl: buildWatchUrl(failedId),
              });
              callbacksRef.current.onErrorFallback();
            },
          },
        });

        playerRef.current = player;
        syncIframeFill(hostRef.current, ariaLabel);
      })
      .catch(() => {
        if (cancelled) return;
        stopPolling();
        callbacksRef.current.onBufferingChange?.(false);
        const failedId = activeVideoIdRef.current || initialVideoIdRef.current;
        callbacksRef.current.onVideoError?.({
          code: -1,
          message: "Could not load the YouTube player.",
          videoId: failedId,
          watchUrl: buildWatchUrl(failedId),
        });
        callbacksRef.current.onErrorFallback();
      });

    return () => {
      cancelled = true;
      isReadyRef.current = false;
      stopPolling();
      if (pauseVerifyTimerRef.current) {
        clearTimeout(pauseVerifyTimerRef.current);
        pauseVerifyTimerRef.current = null;
      }
      const p = playerRef.current;
      playerRef.current = null;
      // Mute, pause & stop cleanly without calling YouTube's destroy() on a React-unmounting DOM node
      // (calling destroy() during React 19 unmount triggers www-widgetapi.js null `.src` TypeError).
      try {
        p?.mute?.();
        p?.pauseVideo?.();
        p?.stopVideo?.();
      } catch {
        // Ignore cleanup errors
      }
      if (hostNode) {
        hostNode.innerHTML = "";
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load new song seamlessly on the existing YT.Player instance (zero iframe remounting!)
  React.useEffect(() => {
    if (activeVideoIdRef.current === videoId) return;
    activeVideoIdRef.current = videoId;
    fallbackIndexRef.current = 0;
    pendingSeekRef.current = null;
    stopPolling();
    callbacksRef.current.onActiveVideoChange?.(videoId);

    if (!isReadyRef.current || !playerRef.current) return;

    desiredPlayingRef.current = autoPlayRef.current;
    callbacksRef.current.onBufferingChange?.(true);
    try {
      playerRef.current.loadVideoById(videoId);
      if (autoPlayRef.current) {
        playerRef.current.playVideo();
      } else {
        playerRef.current.pauseVideo();
      }
    } catch {
      // Ignore transient API errors
    }
  }, [videoId, stopPolling]);

  // Keep YouTube's internal viewport synced with container size changes (Studio <-> Karaoke <-> Floating Disc)
  React.useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof ResizeObserver === "undefined") return;
    let rafId = 0;
    const applySize = () => {
      const rect = host.getBoundingClientRect();
      const w = Math.max(100, Math.round(rect.width));
      const h = Math.max(100, Math.round(rect.height));
      if (rect.width < 10 || rect.height < 10) return;
      if (isReadyRef.current && playerRef.current?.setSize) {
        try {
          playerRef.current.setSize(w, h);
        } catch {
          // Ignore transient sizing errors
        }
      }
      syncIframeFill(host, ariaLabel);
    };
    const observer = new ResizeObserver(() => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(applySize);
    });
    observer.observe(host);
    applySize();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [ariaLabel, syncIframeFill]);

  // Keep mute state synced without recreating the iframe
  React.useEffect(() => {
    try {
      if (!playerRef.current) return;
      if (isMuted) playerRef.current.mute();
      else playerRef.current.unMute();
    } catch {
      // Ignore
    }
  }, [isMuted]);

  // Keep volume synced without recreating the iframe
  React.useEffect(() => {
    try {
      if (!playerRef.current) return;
      const clamped = Math.max(0, Math.min(100, Math.round(volume)));
      playerRef.current.setVolume(clamped);
    } catch {
      // Ignore
    }
  }, [volume]);

  return (
    <div
      ref={hostRef}
      className={cn(
        "relative min-h-[100px] min-w-[100px] w-full h-full overflow-hidden bg-black [&>iframe]:absolute [&>iframe]:inset-0 [&>iframe]:w-full [&>iframe]:h-full [&>iframe]:border-0",
        className
      )}
      aria-label={ariaLabel}
    />
  );
}

interface YouTubeWatchFallbackProps {
  title: string;
  channelName?: string | null;
  thumbnailUrl?: string | null;
  watchUrl: string;
  message?: string;
  accentColor?: string;
  className?: string;
}

export function YouTubeWatchFallback({
  title,
  channelName,
  thumbnailUrl,
  watchUrl,
  message = "Embedding is unavailable for this video.",
  accentColor = "#C8FF00",
  className,
}: YouTubeWatchFallbackProps) {
  return (
    <div
      className={cn(
        "relative flex min-h-[200px] min-w-[200px] w-full h-full flex-col items-center justify-center overflow-hidden bg-[#0A0716] p-4 text-center",
        className
      )}
    >
      {thumbnailUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumbnailUrl}
          alt={title}
          className="absolute inset-0 h-full w-full object-cover opacity-25 blur-sm scale-105"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/65 to-black/55" />
      <div className="relative z-10 flex max-w-xs flex-col items-center gap-2.5">
        <div
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/55"
          style={{ color: accentColor }}
        >
          <VideoOff className="h-4 w-4" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold text-white line-clamp-1">{title}</p>
          {channelName && (
            <p className="font-mono text-[10px] uppercase tracking-wider text-white/60 line-clamp-1">
              {channelName}
            </p>
          )}
          <p className="text-xs text-white/75 leading-snug">{message}</p>
        </div>
        <a
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-extrabold text-[#06040D] transition-transform active:scale-95"
          style={{ backgroundColor: accentColor }}
        >
          Watch on YouTube
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
