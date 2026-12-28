import type { Metadata } from "next";
import Link from "next/link";
import { AgreementControl } from "@/components/legal/agreement-gate";
import { Contact, LegalPage, type Section } from "@/components/legal/legal-page";
import { GOOGLE_PRIVACY, YOUTUBE_TERMS } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What Musiroc stores on your device, what it sends to music and AI services, and how to manage your information.",
};

const sections: Section[] = [
  { id: "overview", title: "Who handles your information", body: <>
    <p>Krishna Baviskar maintains Musiroc. Contact <Contact /> about this policy, a privacy concern or a request about your data. This policy describes the Musiroc web app and its installed web version. A copy hosted by someone else may use different providers or settings.</p>
    <p>You can use this version without a Musiroc account. Your Vault is tied to a browser profile on a device. Musiroc does not provide cloud account sync, take payment details or ask for your YouTube password.</p>
  </> },
  { id: "visits", title: "Visits and searches", body: <>
    <p>To deliver a page, the website and its hosting infrastructure receive network requests that can include your IP address, browser and device information, requested URL, referring page, time and response status. Logs may be used for delivery, troubleshooting, security and abuse prevention.</p>
    <p>After agreement, searching can send partial queries as you type. These may include artist names, titles or lyric fragments. Musiroc uses them to find tracks, suggestions, images, credits and lyrics. Links to songs, shows and artists can contain your search or selection in the URL, which may remain in browser history, caches and server logs or be visible to someone you share it with.</p>
    <p>Browsing charts, playlists, Shows and artist profiles can trigger automatic lookups, including refreshes while a page is visible. Artist comparisons use a sample of available songs to estimate statistics.</p>
  </> },
  { id: "playback", title: "Playback and recommendations", body: <>
    <p>Choosing a song can send its title, artist, album, duration and video ID to Musiroc to resolve playback and synchronize lyrics. The player uses playback progress, audio settings, buffering, errors and available alternatives to update the interface, resume sessions and switch sources.</p>
    <p>For autoplay and Next, the browser may send a mood label inferred from song text and metadata, genre, the current track and up to 40 recent title or video identifiers to avoid repeats. The app may prepare a queued or recommended song before the current song ends. Manual queues can play even when automatic recommendations are off.</p>
    <p>Lyrics mode and the floating disc can keep an embedded player active. A hidden video can still exchange information with YouTube. Pause or close playback to stop listening.</p>
  </> },
  { id: "creative-tools", title: "Lyrics, AI and creative tools", body: <>
    <ul>
      <li><strong>Paste Bars and Studio.</strong> Custom lyrics are saved in this browser and sent to the Musiroc server to split lines, detect language and analyze rhymes. Opening a song can automatically send the first bar for AI analysis. Selecting lines or changing language can trigger further requests.</li>
      <li><strong>AI explanations.</strong> A request may include the selected line, nearby lines, track and artist, language, syllable counts and rhyme hints. If a reference summary is missing, Song Info can use metadata and a lyrics excerpt of up to 900 characters to generate one.</li>
      <li><strong>Slang.</strong> Chart titles and the local dictionary suggest terms. Asking to decode a term can send the word, artist and surrounding text or song title for an explanation. The browser can save the resulting entry.</li>
      <li><strong>Cypher.</strong> Local beat files play through a browser file URL. Selecting one does not upload that audio to Musiroc. Choosing to score a verse sends the written verse to our server and an AI service. A YouTube beat uses the external player.</li>
      <li><strong>Games and sharing.</strong> Quizzes can use your locally analyzed songs, chart data and searches. Exporting a card or sharing results can put text, artwork, scores and song details in downloads, your clipboard or an app you select. The clipboard paste control reads text on request, subject to browser permissions.</li>
    </ul>
    <p><strong>Keep private material out of these tools.</strong> Avoid submitting sensitive details, other people’s personal information or unreleased work you need to keep confidential.</p>
  </> },
  { id: "device", title: "Storage on your device", body: <>
    <p>Musiroc uses browser local storage for the accepted policy version, Studio settings, volume, mute, autoplay, player position, the current song and playback time, lyric offsets, saved bars, likes, play history, playlists, Up Next, game streaks and answers, custom lyrics, slang, analysis results and video matches.</p>
    <p>Some collections have size limits. For example, this version keeps up to 100 play history entries, 200 likes, 120 saved bars and 25 recent analyzed songs. Playlists and custom lyrics have no scheduled expiry. Your browser may evict data sooner. Other people using your browser profile may see it.</p>
    <p>After agreement, Musiroc can register a service worker for the installed app and offline page support. It can cache successful same-site page and asset requests, including URLs with query parameters. It skips API requests. This cache does not provide offline copies of streamed songs.</p>
  </> },
  { id: "providers", title: "Outside services and cookies", body: <>
    <p>We use the following services depending on the feature and deployment. Direct browser requests can reveal network and device information to the receiving service. Server requests can pass the query, identifiers, metadata or text needed for a lookup.</p>
    <ul>
      <li><strong>YouTube and Google.</strong> Musiroc uses YouTube API Services, including the embedded player, for search, video details, charts and playback. Google may receive video IDs, player interactions, device identifiers and IP addresses, use cookies or similar storage, associate activity with a signed-in account and serve ads. The player script can load before you press Play. See the <a href={GOOGLE_PRIVACY}>Google Privacy Policy</a>, <a href={YOUTUBE_TERMS}>YouTube Terms of Service</a> and <a href="https://myactivity.google.com/">Google activity controls</a>.</li>
      <li><strong>Catalogs and media.</strong> Apple Music and iTunes supply search results, charts, artwork and previews. LRCLIB and lyrics.ovh provide lyrics. Wikipedia supplies song information. Google Fonts provides typefaces. Artwork and media may load from their providers’ delivery networks. See <a href="https://www.apple.com/legal/privacy/">Apple’s privacy information</a> and the <a href="https://foundation.wikimedia.org/wiki/Policy:Privacy_policy">Wikimedia Privacy Policy</a>.</li>
      <li><strong>AI processing.</strong> Depending on server configuration, requests may go to OpenRouter and an underlying model provider, Google Gemini, OpenAI, Anthropic or another configured compatible service. Providers can differ in how they retain, review and use prompts and outputs. See <a href="https://openrouter.ai/docs/guides/privacy/data-collection">OpenRouter data practices</a>, <a href="https://openai.com/policies/privacy-policy/">OpenAI privacy</a>, <a href="https://www.anthropic.com/legal/privacy">Anthropic privacy</a> and <a href={GOOGLE_PRIVACY}>Google privacy</a>. Ask us which service handled a particular request.</li>
    </ul>
    <p>The app code does not include a separate advertising tracker or a feature for selling your personal information. Third parties may use their own measurement and advertising technology. Browser privacy controls can limit cookies and storage, which may affect playback and saved preferences.</p>
  </> },
  { id: "retention", title: "Server storage and sharing", body: <>
    <p>For faster responses, server processes cache some results. Typical reuse windows include five minutes for charts, six hours for video matches, twelve hours for song information and up to a day for playlist artwork. These windows control reuse and do not guarantee immediate erasure.</p>
    <p>The AI response cache holds up to 600 entries per server process. Keys may include submitted words, lines or part of a verse. Results may contain excerpts and can be reused across users for matching keys. This cache has no fixed time limit. Entries can leave it when replaced, evicted or when the process ends.</p>
    <p>Hosting logs, email correspondence and outside services have separate retention schedules. We use support correspondence to respond and resolve issues. We may disclose information when legally required or necessary to address abuse or protect users. Providers may process data in other countries. No online system or browser storage is guaranteed secure.</p>
  </> },
  { id: "choices", title: "Your choices and deletion", body: <>
    <ul>
      <li><strong>Before agreement.</strong> You can read both policies or decline. Agreeing saves the policy version in this browser. If storage is blocked, you may be asked again on your next visit.</li>
      <li><strong>Remove individual items.</strong> In Vault you can unlike a track, remove playlist songs, delete saved bars and clear play history. Disabling autoplay stops automatic recommendations from advancing playback.</li>
      <li><strong>Clear local data.</strong> Save a separate copy of anything you want to keep. Close Musiroc tabs, then use your browser’s site settings to clear this site’s data, including local storage and cached content. This can permanently erase your Vault, custom lyrics, settings and saved agreement. Clear browser history separately if needed.</li>
      <li><strong>External copies.</strong> These steps do not delete server logs, provider records, downloaded files, emails or copies shared with other people. Use the relevant provider’s controls or contact us for help.</li>
    </ul>
    <p>Resetting agreement stops the app in this browser and asks you again before access. Your locally saved music library stays in place. Requests already sent may finish.</p>
    <AgreementControl />
  </> },
  { id: "requests", title: "Rights and requests", body: <>
    <p>Depending on local law, you may be able to request access, correction, deletion, a copy of your information, restrictions on use or a review of a decision. You may also be able to object to processing, withdraw consent or complain to a local privacy authority. Where consent applies, withdrawal affects future processing.</p>
    <p>Email <Contact /> with the feature, approximate date, relevant page and what you would like us to do. We may need enough information to verify the request. Please do not send passwords, full lyrics or identity documents in your initial message. We cannot retrieve browser-only records remotely.</p>
  </> },
  { id: "children", title: "Children and guardians", body: <>
    <p>Musiroc is intended for a general music audience. It does not ask for a date of birth. Some media and explanations contain mature language. Parents and guardians should review the <Link href="/terms#agreement">eligibility terms</Link> and connected services’ rules. If you believe a child submitted personal information without required permission, contact us so we can investigate and take appropriate action.</p>
  </> },
  { id: "updates", title: "Policy updates and contact", body: <>
    <p>We will update this page and its effective date as practices change. When the agreement version changes, the app asks you to review it again. See also the <Link href="/terms">Terms &amp; Conditions</Link>.</p>
    <p>For privacy questions or complaints, contact Krishna Baviskar at <Contact />.</p>
  </> },
];

export default function PrivacyPage() {
  return <LegalPage path="/privacy" intro="Your Vault lives in your browser. Search, playback and AI tools also send requests outside your device. Here’s what goes where and how you can manage it." sections={sections} />;
}
