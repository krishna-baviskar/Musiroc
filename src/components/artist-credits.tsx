import * as React from "react";
import Link from "next/link";

export function ArtistCredits({ artist }: { artist: string }) {
  return <>{artist.split(/,\s*|\s+&\s+|\s+feat\.?\s+/i).filter(Boolean).map((name, i) => (
    <React.Fragment key={i}>
      {i > 0 && ", "}
      <Link className="hover:text-[#C8FF00] hover:underline" href={`/artists?artist=${encodeURIComponent(name.trim())}`}>{name}</Link>
    </React.Fragment>
  ))}</>;
}
