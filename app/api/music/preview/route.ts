import { NextResponse } from "next/server";

// Using Deezer API - no authentication required
// Deezer provides 30-second previews for free

// Only the tracks the site plays, so this can't be used as an open Deezer
// proxy. Add an ID here when components/current-listen.tsx plays a new one.
const ALLOWED_TRACK_IDS = new Set(["3579493971"]);
const TRACK_ID_PATTERN = /^\d{1,15}$/;
const DEEZER_TIMEOUT_MS = 5_000;
// Deezer signs preview links for about 15 minutes and the player may sit
// idle before playing, so a cached link must still be fresh.
const SUCCESS_CACHE_CONTROL = "public, s-maxage=60, stale-while-revalidate=60";

function isDeezerCdnUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.endsWith(".dzcdn.net");
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  const trackId = new URL(request.url).searchParams.get("trackId");

  if (!trackId || !TRACK_ID_PATTERN.test(trackId)) {
    return NextResponse.json({ error: "Invalid trackId" }, { status: 400 });
  }
  if (!ALLOWED_TRACK_IDS.has(trackId)) {
    return NextResponse.json({ error: "Track not found" }, { status: 404 });
  }

  try {
    const response = await fetch(`https://api.deezer.com/track/${trackId}`, {
      signal: AbortSignal.any([
        request.signal,
        AbortSignal.timeout(DEEZER_TIMEOUT_MS),
      ]),
    });
    if (!response.ok) {
      return NextResponse.json(
        { error: "Failed to fetch track preview" },
        { status: 502 }
      );
    }

    const track = await response.json();
    if (track?.error) {
      const notFound = track.error.code === 800;
      return NextResponse.json(
        { error: notFound ? "Track not found" : "Failed to fetch track preview" },
        { status: notFound ? 404 : 502 }
      );
    }

    if (!isDeezerCdnUrl(track?.preview)) {
      return NextResponse.json(
        { error: "No preview available for this track" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        previewUrl: track.preview,
        name: track.title,
        artist: track.artist?.name,
        album: track.album?.title,
        albumArt: track.album?.cover_xl || track.album?.cover_big,
      },
      { headers: { "Cache-Control": SUCCESS_CACHE_CONTROL } }
    );
  } catch (error) {
    if (request.signal.aborted) {
      return new Response(null, { status: 499 }); // the visitor left
    }
    if (error instanceof Error && error.name === "TimeoutError") {
      return NextResponse.json(
        { error: "Upstream request timed out" },
        { status: 504 }
      );
    }
    console.error("Deezer API error:", error);
    return NextResponse.json(
      { error: "Failed to fetch track preview" },
      { status: 500 }
    );
  }
}
