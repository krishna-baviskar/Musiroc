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
    <main className="grid min-h-dvh place-items-center bg-[radial-gradient(ellipse_at_20%_5%,#281743,transparent_60%),radial-gradient(ellipse_at_90%_90%,#172615,transparent_50%)] px-4 py-10">
      <section aria-labelledby="agreement-title" className="w-full max-w-xl rounded-[2rem] border border-white/15 bg-[#0d0a17]/95 p-6 shadow-2xl sm:p-10">
        <MusirocLogo />
        <h1 id="agreement-title" className="mb-3 mt-8 text-3xl font-black tracking-tight sm:text-4xl">Before you press play<span className="text-[#C8FF00]">.</span></h1>
        <p className="text-sm leading-6 text-white/75">Musiroc saves your library and playback history in this browser. It uses external music services and AI. Opening a song can send lyrics and nearby lines for analysis, including text you paste.</p>
        <div className="my-6 divide-y divide-white/10 border-y border-white/10">
          {LEGAL_LINKS.map(({href, label}) => {
            const Icon = href === "/terms" ? FileText : ShieldCheck;
            return <Link key={href} href={href} className="flex items-center gap-3 py-4 font-bold hover:text-[#C8FF00]">
              <Icon aria-hidden className="size-5 text-[#C8FF00]" />{label}<ChevronRight aria-hidden className="ml-auto size-4" />
            </Link>;
          })}
        </div>
        <p className="text-sm leading-6 text-white/70">By choosing “Agree and continue”, you agree to Musiroc’s Terms &amp; Conditions, Privacy Policy and the <a href={YOUTUBE_TERMS} className="underline" target="_blank" rel="noreferrer">YouTube Terms of Service</a>. YouTube may use cookies and show ads. See the <a href={GOOGLE_PRIVACY} className="underline" target="_blank" rel="noreferrer">Google Privacy Policy</a>.</p>
        {declined ? (
          <div className="mt-6 space-y-4" role="status">
            <p>Playback and search are off. You can still read both pages or close this tab.</p>
            <button type="button" onClick={() => setDeclined(false)} className="text-[#C8FF00] underline">Review my choice</button>
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" onClick={() => setAgreement(true)} className="inline-flex flex-auto items-center justify-center gap-2 rounded-full bg-[#C8FF00] px-5 py-3 font-bold text-black hover:bg-lime-200">Agree and continue <ArrowRight className="size-4" /></button>
            <button type="button" onClick={() => setDeclined(true)} className="flex-auto rounded-full border border-white/25 px-5 py-3 font-bold hover:bg-white/10">Decline</button>
          </div>
        )}
        <p className="mt-4 text-xs leading-5 text-white/55">Your choice to agree is saved in this browser. Reset it anytime in the Privacy Policy.</p>
        <noscript>Enable JavaScript to use the studio. You can read the policies without it.</noscript>
      </section>
    </main>
  );
}
