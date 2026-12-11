"use client";

import Hls from "hls.js";
import { useEffect, useRef } from "react";
import { watchHls } from "@/lib/hls-watch";
import { proxyUrl } from "@/lib/proxy-url";
import type { StreamType } from "@/lib/types";

export interface Source {
  key: string;
  title: string;
  type: StreamType;
  url: string;
  youtubeId?: string;
  isLive: boolean;
  durationSeconds?: number;
  useProxy?: boolean;
  referer?: string;
  userAgent?: string;
  sandbox: boolean;
}

export interface Controls {
  toggleMute: () => void;
  /** Jumps forward, or back when negative. */
  seek: (seconds: number) => void;
  /** Play or pause, for keyboards and TV remotes. */
  togglePlay: () => void;
}

export interface EngineProps {
  source: Source;
  /** 0–1: where to join the programme, for channel surfing. */
  startFraction?: number;
  /** The engine hands up what the keyboard can control, and null when it goes away. */
  onControls: (controls: Controls | null) => void;
  onEnded: () => void;
  onPlaying: () => void;
  /** Whether the picture is actually moving: false when paused, ended, failed or gone. */
  onPlayState: (playing: boolean) => void;
  onDuration: (seconds: number) => void;
  onError: (message: string) => void;
}

/** Keeps the newest callbacks reachable without restarting the player when they change. */
function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}

export function VideoEngine(props: EngineProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const latest = useLatest(props);
  const { type, url, useProxy, referer, userAgent } = props.source;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const { onControls } = latest.current;
    const source = useProxy ? proxyUrl(url, { referer, userAgent }) : url;
    const hint = useProxy ? "" : " The host may block cross-origin playback; try the proxy.";
    let hls: Hls | undefined;

    const play = () => {
      // Browsers may refuse autoplay with sound; fall back to muted.
      video.play().catch(() => {
        video.muted = true;
        video.play().catch(() => {});
      });
    };
    const onMetadata = () => {
      const { startFraction, source: current, onDuration } = latest.current;
      if (Number.isFinite(video.duration) && video.duration > 0 && !current.isLive) {
        onDuration(video.duration);
        if (startFraction) video.currentTime = video.duration * startFraction;
      }
      play();
    };
    const { onPlayState } = latest.current;
    const onStopped = () => onPlayState(false);
    const onEnded = () => latest.current.onEnded();
    const onPlaying = () => {
      onPlayState(true);
      latest.current.onPlaying();
    };
    const onVideoError = () => {
      onPlayState(false);
      latest.current.onError(`This stream could not be played.${hint}`);
    };

    video.addEventListener("loadedmetadata", onMetadata);
    video.addEventListener("ended", onEnded);
    video.addEventListener("playing", onPlaying);
    video.addEventListener("pause", onStopped);
    video.addEventListener("ended", onStopped);
    onControls({
      toggleMute: () => (video.muted = !video.muted),
      seek: (seconds) => (video.currentTime = Math.max(0, video.currentTime + seconds)),
      togglePlay: () => (video.paused ? video.play().catch(() => {}) : video.pause()),
    });

    if (type === "hls" && Hls.isSupported()) {
      hls = new Hls();
      watchHls(hls);
      let recovered = false;
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) {
          recovered = true;
          hls?.recoverMediaError();
          return;
        }
        hls?.destroy();
        onPlayState(false);
        latest.current.onError(
          data.type === Hls.ErrorTypes.NETWORK_ERROR
            ? `The stream could not be loaded. It may be offline.${hint}`
            : "This stream uses a format the browser cannot decode.",
        );
      });
      hls.loadSource(source);
      hls.attachMedia(video);
    } else {
      // MP4/WebM, or Safari's built-in HLS.
      video.addEventListener("error", onVideoError);
      video.src = source;
    }

    return () => {
      onControls(null);
      onPlayState(false);
      video.removeEventListener("pause", onStopped);
      video.removeEventListener("ended", onStopped);
      hls?.destroy();
      video.removeEventListener("error", onVideoError);
      video.removeEventListener("loadedmetadata", onMetadata);
      video.removeEventListener("ended", onEnded);
      video.removeEventListener("playing", onPlaying);
      video.removeAttribute("src");
      video.load();
    };
  }, [type, url, useProxy, referer, userAgent, latest]);

  return <video ref={videoRef} controls playsInline className="h-full w-full bg-black" />;
}

interface YTPlayer {
  destroy(): void;
  getDuration(): number;
  getCurrentTime(): number;
  getPlayerState(): number;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  isMuted(): boolean;
  mute(): void;
  unMute(): void;
}

interface YTNamespace {
  Player: new (element: HTMLElement, options: Record<string, unknown>) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let youtubeApi: Promise<YTNamespace> | null = null;

function loadYouTubeApi() {
  youtubeApi ??= new Promise<YTNamespace>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      youtubeApi = null;
      script.remove();
      reject(new Error("blocked"));
    };
    document.head.appendChild(script);
  });
  return youtubeApi;
}

const YOUTUBE_ERRORS: Record<number, string> = {
  100: "This video was removed or is private.",
  101: "The uploader doesn't allow this video to play outside YouTube.",
  150: "The uploader doesn't allow this video to play outside YouTube.",
};

/** The IFrame Player API (on youtube-nocookie.com) is what reports "ended" and embed errors. */
export function YouTubeEngine(props: EngineProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const latest = useLatest(props);
  const videoId = props.source.youtubeId;

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !videoId) return;
    const { onControls, onPlayState, startFraction, source } = latest.current;
    // YouTube replaces this node with its iframe, so React must not own it.
    const mount = document.createElement("div");
    host.appendChild(mount);
    let player: YTPlayer | undefined;
    let disposed = false;
    let measured = false;
    // The player reports the old time for a moment after a jump, so quick presses build on the last target.
    let jump = { to: 0, at: 0 };
    let autoplayCheck: ReturnType<typeof setTimeout> | undefined;
    const join = !source.isLive && startFraction ? startFraction : 0;
    const start = join && source.durationSeconds ? Math.floor(source.durationSeconds * join) : 0;

    loadYouTubeApi().then(
      (YT) => {
        if (disposed) return;
        player = new YT.Player(mount, {
          host: "https://www.youtube-nocookie.com",
          videoId,
          width: "100%",
          height: "100%",
          playerVars: { autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1, ...(start && { start }) },
          events: {
            onReady: () => {
              onControls({
                toggleMute: () => (player!.isMuted() ? player!.unMute() : player!.mute()),
                togglePlay: () => (player!.getPlayerState() === 1 ? player!.pauseVideo() : player!.playVideo()),
                seek: (seconds) => {
                  const from = Date.now() - jump.at < 1000 ? jump.to : player!.getCurrentTime();
                  jump = { to: Math.max(0, from + seconds), at: Date.now() };
                  player!.seekTo(jump.to, true);
                },
              });
              player!.playVideo();
              // Browsers may refuse autoplay with sound (e.g. on first load); fall back to muted.
              autoplayCheck = setTimeout(() => {
                const state = player!.getPlayerState();
                if (state !== -1 && state !== 5) return; // -1 unstarted, 5 cued
                player!.mute();
                player!.playVideo();
              }, 1500);
            },
            onStateChange: ({ data }: { data: number }) => {
              if (data === 1) onPlayState(true);
              if (data === 0 || data === 2) onPlayState(false);
              if (data === 0) latest.current.onEnded();
              if (data !== 1) return;
              latest.current.onPlaying();
              if (measured || source.isLive) return;
              measured = true;
              const duration = player!.getDuration();
              if (!duration) return;
              latest.current.onDuration(duration);
              // Length was unknown until now, so seek after the fact.
              if (join && !start) player!.seekTo(duration * join, true);
            },
            onError: ({ data }: { data: number }) => {
              onPlayState(false);
              latest.current.onError(YOUTUBE_ERRORS[data] ?? "YouTube couldn't play this video.");
            },
          },
        });
      },
      () => latest.current.onError("The YouTube player couldn't load. Check your connection or content blocker."),
    );

    return () => {
      disposed = true;
      clearTimeout(autoplayCheck);
      onControls(null);
      onPlayState(false);
      player?.destroy();
      host.replaceChildren();
    };
  }, [videoId, latest]);

  return <div ref={hostRef} className="h-full w-full [&>iframe]:h-full [&>iframe]:w-full" />;
}

export function EmbedEngine({ source }: { source: Source }) {
  return (
    <iframe
      src={source.url}
      title={source.title}
      {...(source.sandbox && { sandbox: "allow-scripts allow-same-origin allow-forms allow-presentation" })}
      allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      className="h-full w-full border-0"
    />
  );
}
