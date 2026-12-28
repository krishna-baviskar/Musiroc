import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowUp, ArrowUpRight } from "lucide-react";
import { MusirocLogo } from "@/components/brand/musiroc-logo";
import { CONTACT, LEGAL_DATE, LEGAL_LINKS, LEGAL_VERSION } from "@/lib/legal";

export type Section = { id: string; title: string; body: ReactNode };

export function Contact() {
  return <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;
}

export function LegalPage({ path, intro, sections }: {
  path: "/terms" | "/privacy"; intro: string; sections: Section[];
}) {
  const current = LEGAL_LINKS.find(item => item.href === path)!;
  const other = LEGAL_LINKS.find(item => item.href !== path)!;
  const accent = path === "/terms" ? "text-[#C8FF00]" : "text-[#65EDFF]";
  return (
    <div id="top" className="min-h-screen bg-[#090711] text-[#F7F6FF]">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-10">
          <Link href="/" aria-label="Musiroc home"><MusirocLogo /></Link>
          <Link href="/" className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm font-semibold hover:border-[#C8FF00]"><ArrowLeft className="size-4" /> Home</Link>
        </div>
      </header>
      <main>
        <div className="border-b border-white/10 bg-[radial-gradient(ellipse_at_85%_0%,#302047,transparent_65%)]">
          <div className="mx-auto max-w-6xl px-5 py-10 sm:px-10 sm:py-16">
            <nav aria-label="Policies" className="mb-8 flex flex-wrap gap-2 text-xs font-bold sm:text-sm">
              {LEGAL_LINKS.map(item => (
                <Link key={item.href} href={item.href} aria-current={item.href === path ? "page" : undefined}
                  className="rounded-full border border-white/15 px-4 py-2 hover:border-white/50 aria-[current=page]:bg-white aria-[current=page]:text-black">{item.label}</Link>
              ))}
            </nav>
            <h1 className="font-[family-name:var(--font-display)] text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">{current.label}<span className={accent}>.</span></h1>
            <p className="mt-5 max-w-2xl text-lg leading-7 text-white/80">{intro}</p>
            <p className={`mt-5 font-mono text-xs uppercase tracking-widest ${accent}`}>Effective <time dateTime={LEGAL_VERSION}>{LEGAL_DATE}</time></p>
          </div>
        </div>
        <div className="mx-auto grid max-w-6xl items-start gap-8 px-5 py-10 sm:px-10 lg:grid-cols-[15rem_1fr] lg:gap-16">
          <nav aria-label="On this page" className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 lg:sticky lg:top-6 lg:max-h-[88dvh] lg:overflow-auto">
            <h2 className={`mb-3 font-mono text-xs uppercase tracking-widest ${accent}`}>On this page</h2>
            <ol className="grid gap-1 sm:grid-cols-2 lg:grid-cols-1">
              {sections.map(({id,title},i) => <li key={id}>
                <a href={`#${id}`} className="flex gap-3 py-1.5 text-sm text-white/75 hover:text-white">
                  <span className="font-mono text-xs text-white/50">{String(i+1).padStart(2,"0")}</span>{title}
                </a>
              </li>)}
            </ol>
          </nav>
          <article className="min-w-0 max-w-prose divide-y divide-white/10 text-[1.05rem] leading-7 text-white/80 [overflow-wrap:anywhere] [&_a]:text-[#9DEBF3] [&_a]:underline [&_a]:underline-offset-4 [&_strong]:text-white [&_ul]:list-disc [&_ul]:space-y-3 [&_ul]:pl-5">
            {sections.map(({id,title,body},i) => (
              <section key={id} id={id} className="scroll-mt-6 space-y-4 py-8 first:pt-0">
                <h2 className="flex items-baseline gap-3 text-2xl font-bold tracking-tight text-white">
                  <span className={`font-mono text-sm ${accent}`}>{String(i+1).padStart(2,"0")}</span>{title}
                </h2>
                {body}
              </section>
            ))}
          </article>
        </div>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 border-t border-white/15 px-5 pb-28 pt-6 text-sm sm:px-10">
        <Link href={other.href} className="inline-flex items-center gap-2 font-bold hover:text-[#C8FF00]">{other.label}<ArrowUpRight className="size-4" /></Link>
        <a href="#top" className="inline-flex items-center gap-2">Back to top <ArrowUp className="size-4" /></a>
      </footer>
    </div>
  );
}
