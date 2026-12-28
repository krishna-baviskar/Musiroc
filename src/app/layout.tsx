import type { Metadata, Viewport } from "next";
import { PwaRegister } from "@/components/pwa/pwa-register";
import { GlobalPlayerProvider } from "@/components/player/global-player-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "MUSIROC — Drop a song. Decode the bars.",
    template: "%s · MUSIROC",
  },
  description:
    "Search any rap song, vibe to synced lyrics, and tap any line for an instant Hinglish bar breakdown.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MUSIROC",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "16x16" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#06040D",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://www.youtube.com" />
        <link rel="preconnect" href="https://i.ytimg.com" />
        <link rel="dns-prefetch" href="https://www.youtube.com" />
        <link rel="dns-prefetch" href="https://i.ytimg.com" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;500;600;700;800&family=DM+Mono:wght@400;500&family=Syne:wght@600;700;800&display=swap"
        />
      </head>
      <body className="bg-[#06040D] text-[#F7F6FF] font-sans antialiased selection:bg-[#C8FF00] selection:text-[#06040D]">
        <PwaRegister />
        <GlobalPlayerProvider>{children}</GlobalPlayerProvider>
      </body>
    </html>
  );
}
