import type { Metadata, Viewport } from "next";
import { AgreementGate } from "@/components/legal/agreement-gate";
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
      <body className="bg-[#06040D] text-[#F7F6FF] font-sans antialiased selection:bg-[#C8FF00] selection:text-[#06040D]">
        <AgreementGate>{children}</AgreementGate>
      </body>
    </html>
  );
}
