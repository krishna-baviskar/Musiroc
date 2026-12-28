"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ChevronRight, FileText, ShieldCheck } from "lucide-react";
import { MusirocLogo } from "@/components/brand/musiroc-logo";
import { GlobalPlayerProvider } from "@/components/player/global-player-provider";
import { PwaRegister } from "@/components/pwa/pwa-register";
import { LEGAL_LINKS, LEGAL_VERSION, YOUTUBE_TERMS, GOOGLE_PRIVACY } from "@/lib/legal";

const key = "musiroc_agreement";
const change = "musiroc-agreement-change";
let temporary: boolean | null = null;

function accepted() {
  if (temporary !== null) return temporary;
  try { return localStorage.getItem(key) === LEGAL_VERSION; }
  catch { return false; }
}

function setAgreement(allow: boolean) {
  try {
    if (allow) localStorage.setItem(key, LEGAL_VERSION);
    else localStorage.removeItem(key);
    temporary = null;
  } catch {
    temporary = allow;
  }
  window.dispatchEvent(new Event(change));
}

function subscribe(callback: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key === key || event.key === null) {
      temporary = null;
      callback();
    }
  };
  window.addEventListener(change, callback);
  window.addEventListener("storage", sync);
  return () => {
    window.removeEventListener(change, callback);
    window.removeEventListener("storage", sync);
  };
}

function useAgreement() {
  return useSyncExternalStore(subscribe, accepted, () => false);
}

export function AgreementControl() {
  const allowed = useAgreement();
  return allowed ? (
    <button type="button" className="rounded-full border border-white/30 px-5 py-2 text-sm font-bold text-white hover:border-[#C8FF00]"
      onClick={() => setAgreement(false)}>Reset agreement and stop playback</button>
  ) : <p role="status">No current agreement is saved in this browser.</p>;
}

export function AgreementGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const allowed = useAgreement();
  const [declined, setDeclined] = useState(false);
  if (allowed) {
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;500;600;700;800&family=DM+Mono:wght@400;500&family=Syne:wght@600;700;800&display=swap" />
        <PwaRegister />
        <GlobalPlayerProvider>{children}</GlobalPlayerProvider>
      </>
    );
  }
  if (LEGAL_LINKS.some(item => item.href === pathname)) return children;
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-[#06040D] px-6 py-12">
      {/* Full-bleed blurred landing page hero (local snapshots only — zero external requests before Agree) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 scale-[1.03] bg-[url('/bg/landing-hero-preview-mobile.jpg')] sm:bg-[url('/bg/landing-hero-preview-desktop.jpg')] bg-cover bg-center blur-[7px] brightness-[0.82] saturate-125"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_50%_48%,rgba(6,4,13,0.68),rgba(6,4,13,0.34)_75%)]"
      />

      {/* Frameless content floating directly over the blurred background — no box or border */}
      <section aria-labelledby="agreement-title" className="relative z-10 w-full max-w-md text-white">
        <div className="scale-90 origin-left">
          <MusirocLogo />
        </div>
        <h1
          id="agreement-title"
          className="mb-2.5 mt-5 text-2xl font-black tracking-tight sm:text-3xl [text-shadow:0_4px_24px_rgba(0,0,0,0.6)]"
        >
          Before you press play<span className="text-[#C8FF00]">.</span>
        </h1>
        <p className="text-xs sm:text-[13px] leading-5 text-white/80">Musiroc saves your library and playback history in this browser. It uses external music services and AI. Opening a song can send lyrics and nearby lines for analysis, including text you paste.</p>
        <div className="my-5 divide-y divide-white/15 border-y border-white/15">
          {LEGAL_LINKS.map(({href, label}) => {
            const Icon = href === "/terms" ? FileText : ShieldCheck;
            return <Link key={href} href={href} className="flex items-center gap-2.5 py-3 text-xs sm:text-sm font-bold text-white/95 hover:text-[#C8FF00] transition-colors">
              <Icon aria-hidden className="size-4 text-[#C8FF00]" />{label}<ChevronRight aria-hidden className="ml-auto size-3.5" />
            </Link>;
          })}
        </div>
        <p className="text-[11px] sm:text-xs leading-5 text-white/75">By choosing “Agree and continue”, you agree to Musiroc’s Terms &amp; Conditions, Privacy Policy and the <a href={YOUTUBE_TERMS} className="underline hover:text-white" target="_blank" rel="noreferrer">YouTube Terms of Service</a>. YouTube may use cookies and show ads. See the <a href={GOOGLE_PRIVACY} className="underline hover:text-white" target="_blank" rel="noreferrer">Google Privacy Policy</a>.</p>
        {declined ? (
          <div className="mt-5 space-y-3 text-xs sm:text-sm" role="status">
            <p className="text-white/90">Playback and search are off. You can still read both pages or close this tab.</p>
            <button type="button" onClick={() => setDeclined(false)} className="text-[#C8FF00] underline cursor-pointer">Review my choice</button>
          </div>
        ) : (
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" onClick={() => setAgreement(true)} className="inline-flex flex-auto items-center justify-center gap-1.5 rounded-full bg-[#C8FF00] px-5 py-2.5 text-xs sm:text-sm font-bold text-black hover:bg-lime-200 transition-colors cursor-pointer">Agree and continue <ArrowRight className="size-3.5" /></button>
            <button type="button" onClick={() => setDeclined(true)} className="flex-auto rounded-full bg-white/10 px-5 py-2.5 text-xs sm:text-sm font-bold text-white backdrop-blur-md hover:bg-white/20 transition-colors cursor-pointer">Decline</button>
          </div>
        )}
        <p className="mt-4 text-[10.5px] leading-4 text-white/60">Your choice to agree is saved in this browser. Reset it anytime in the Privacy Policy.</p>
        <noscript>Enable JavaScript to use the studio. You can read the policies without it.</noscript>
      </section>
    </main>
  );
}
