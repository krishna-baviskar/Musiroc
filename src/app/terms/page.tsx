import type { Metadata } from "next";
import Link from "next/link";
import { Contact, LegalPage, type Section } from "@/components/legal/legal-page";
import { YOUTUBE_TERMS } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "Rules for using Musiroc, music playback, lyrics, creative tools, artist profiles, playlists and sharing.",
};

const sections: Section[] = [
  { id: "agreement", title: "Your agreement", body: <>
    <p>These terms govern your use of Musiroc, a music discovery and lyric analysis project maintained by Krishna Baviskar. By selecting “Agree and continue”, you accept these terms and the <Link href="/privacy">Privacy Policy</Link>. If you decline, you can still read both pages.</p>
    <p>You must be able to agree to these terms where you live. If you need permission from a parent or guardian, review the terms together and obtain that permission first. You must also meet the age and access requirements of any connected service you use. Some tracks, lyrics, artwork and explanations contain explicit or mature material.</p>
  </> },
  { id: "features", title: "Using Musiroc", body: <>
    <p>You can use Musiroc for personal listening, music discovery, study and creative practice. This version has no Musiroc subscription or checkout. Your internet provider and external services may charge you separately.</p>
    <ul>
      <li><strong>Studio and karaoke.</strong> Search by song or artist, play available media, read synced or unsynced lyrics, adjust timing, explore rhymes and decode lines. Some songs have only a preview, missing lyrics or no playable source.</li>
      <li><strong>Shows and artists.</strong> Charts, playlists, artist credits, competitions and catalogs depend on available sources. Rankings can be delayed. Credits, song matches and discographies may be incomplete.</li>
      <li><strong>Vault and playback.</strong> Save bars, likes and playlists or choose Play Next. Selecting a song can start audio immediately. A queue, autoplay and the floating player can keep music playing across pages. Use Pause, Close or the autoplay control to manage playback.</li>
      <li><strong>Games, Versus and Cypher.</strong> Quizzes, streaks, comparisons, rhyme metrics and verse scores are for entertainment and practice. They carry no cash value and do not establish an artist’s ability or ownership of a work.</li>
    </ul>
  </> },
  { id: "media", title: "Music and external services", body: <>
    <p>Musiroc uses YouTube API Services. By using Musiroc, you agree to be bound by the <a href={YOUTUBE_TERMS}>YouTube Terms of Service</a>. YouTube controls its player, advertising, access restrictions and media availability. A video may be removed, blocked in your region or unavailable for embedding.</p>
    <p>Apple catalog services, lyrics providers, Wikipedia and other linked services have their own rules. Follow those rules when using their content. External links and artist appearances do not imply a partnership or endorsement.</p>
  </> },
  { id: "ownership", title: "Copyright and software", body: <>
    <p>Artists, publishers, labels and other rights holders retain their rights in recordings, lyrics, video, artwork, names and marks. Access through Musiroc gives you no general right to download, redistribute, sell, publicly perform or synchronize those works with other media.</p>
    <p>The <a href="https://github.com/krishna-baviskar/Musiroc/blob/main/LICENSE">MIT license</a> governs the Musiroc source code it covers. Separate licenses apply to dependencies and third-party materials. A playlist saves references to songs. Saving a playlist does not purchase a recording or provide offline playback rights.</p>
  </> },
  { id: "submissions", title: "Your text, beats and shares", body: <>
    <p>You keep the rights you have in original verses and other materials you supply. Only paste, select or share material you have permission or another lawful basis to use. Respect other people’s privacy. Keep confidential drafts and personal details out of online analysis.</p>
    <p>You authorize Musiroc and its service providers to process, transmit, cache and display your submissions as needed to provide the features described in the Privacy Policy. A beat file you select in Cypher plays locally. Requesting a verse score sends the written verse for analysis.</p>
    <p>Check the content and destination before copying or sharing a lyric card, score, game result or artist comparison. You are responsible for what you publish. Recipients and other apps may keep copies after you remove an item from Vault.</p>
  </> },
  { id: "analysis", title: "AI and interpretation", body: <>
    <p>Musiroc uses software and AI for language detection, lyric explanations, slang definitions, song summaries and writing feedback. Opening a track can automatically start analysis. Outputs may misunderstand a dialect, invent facts or misattribute a quote or credit.</p>
    <p>Treat interpretations as suggestions. Check important details with primary sources before relying on them. An explanation does not establish what an artist intended, and a score does not determine originality or copyright clearance.</p>
  </> },
  { id: "conduct", title: "Acceptable use", body: <>
    <p>Do not use Musiroc to infringe rights, impersonate others, harass people, publish private information or distribute harmful or unlawful content.</p>
    <p>Do not interfere with playback restrictions, remove required attribution, bypass service limits, extract media streams, misuse API credentials, send malicious files or overload the service with automated requests. We may limit access or remove content to address abuse, security issues or legal obligations.</p>
  </> },
  { id: "availability", title: "Availability and responsibility", body: <>
    <p>Musiroc depends on your browser, network, device storage and outside providers. Features can change, stop working or be discontinued. Keep separate copies of your original writing. Clearing site data, storage limits or device changes may erase locally saved work.</p>
    <p>To the extent permitted by law, the service is provided as available, without warranties of uninterrupted operation, accuracy or fitness for a particular purpose. To that same extent, the maintainer excludes liability for indirect or consequential losses arising from use of the service. These terms preserve all rights, remedies and liabilities that applicable law does not allow us to exclude.</p>
  </> },
  { id: "reports", title: "Reporting a rights issue", body: <>
    <p>Email <Contact /> with the work or right involved, the Musiroc page or track link, the relevant timestamp or text, your relationship to the rights holder and a way to reach you. Explain the issue and the correction or removal you seek. Please avoid sending an entire recording or unnecessary personal documents.</p>
    <p>We can review what appears in Musiroc. For material hosted elsewhere, you may also need to contact the original platform. Report technical vulnerabilities privately through the <a href="https://github.com/krishna-baviskar/Musiroc/security/advisories/new">security reporting channel</a>.</p>
  </> },
  { id: "changes", title: "Changes and contact", body: <>
    <p>You may stop using Musiroc at any time. You can reset your agreement from <Link href="/privacy#choices">Privacy choices</Link>. We will post revisions here with an updated effective date and ask you to review a new agreement version before continuing. The law applicable to you determines any mandatory protections and dispute procedures.</p>
    <p>For questions or concerns, contact Krishna Baviskar at <Contact />. Please include the relevant feature, date and a short description of what happened.</p>
  </> },
];

export default function TermsPage() {
  return <LegalPage path="/terms" intro="How you can use Musiroc, what happens to the material you bring, and how to report a problem." sections={sections} />;
}
