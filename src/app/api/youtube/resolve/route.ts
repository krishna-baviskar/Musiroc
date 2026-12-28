import { NextResponse } from "next/server";
import { z } from "zod";
import {
  isValidYouTubeVideoId,
  resolveYouTubeVideo,
} from "@/lib/youtube/video-resolver";

const resolveSchema = z.object({
  title: z.string().trim().min(1, "Song title is required.").max(200),
  artist: z.string().trim().max(200).optional().default(""),
  durationMs: z.number().finite().positive().max(3_600_000).nullable().optional(),
  youtubeVideoId: z.string().trim().max(40).nullable().optional(),
});

export async function POST(request: Request) {
  try {
    const body = resolveSchema.parse(await request.json());

    if (body.youtubeVideoId && !isValidYouTubeVideoId(body.youtubeVideoId)) {
      return NextResponse.json(
        { error: "Invalid YouTube video ID format." },
        { status: 400 }
      );
    }

    const resolved = await resolveYouTubeVideo({
      title: body.title,
      artist: body.artist,
      targetDurationSec: body.durationMs ? Math.round(body.durationMs / 1000) : null,
      existingVideoId: body.youtubeVideoId ?? null,
    });

    return NextResponse.json(resolved);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Invalid YouTube resolve request." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Could not resolve YouTube video right now." },
      { status: 500 }
    );
  }
}
