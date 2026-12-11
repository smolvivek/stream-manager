"use client";

import { Activity, AlertTriangle, ExternalLink, Maximize, Maximize2, RectangleHorizontal, Repeat, RotateCw, Shield, ShieldOff, SkipBack, SkipForward, Star, Trash2, Tv, Waypoints, X } from "lucide-react";
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { youtubeWatchUrl } from "@/lib/youtube";
import Inspector from "./Inspector";
import { EmbedEngine, VideoEngine, YouTubeEngine, type Controls, type Source } from "./engines";
import { IconButton, Toggle, ghostButton, primaryButton } from "./ui";

export interface PlayerHandle {
  toggleMute: () => void;
  togglePlay: () => void;
  seek: (seconds: number) => void;
  toggleFullscreen: () => void;
}

const SKIP_SECONDS = 5;

/** Counts down, then skips. Shown over a failed video while Channel Mode is on. */
function AutoSkip({ onSkip }: { onSkip: () => void }) {
  const [left, setLeft] = useState(SKIP_SECONDS);
  const [cancelled, setCancelled] = useState(false);
  const skip = useRef(onSkip);
  useEffect(() => {
    skip.current = onSkip;
  });
  useEffect(() => {
    if (cancelled) return;
    const timer = setTimeout(() => (left <= 1 ? skip.current() : setLeft(left - 1)), 1000);
    return () => clearTimeout(timer);
  }, [left, cancelled]);
  if (cancelled) return null;
  return (
    <p className="label text-zinc-500">
      Skipping in {left}s ·{" "}
      <button onClick={() => setCancelled(true)} className="underline hover:text-zinc-300">Stay here</button>
    </p>
  );
}

interface Props {
  ref: React.Ref<PlayerHandle>;
  source: Source | null;
  /** Changes whenever the same source should restart. */
  playId: number;
  startFraction?: number;
  mini: boolean;
  theater: boolean;
  /** Skip automatically when something fails. */
  autoSkip: boolean;
  subtitle?: React.ReactNode;
  extra?: React.ReactNode;
  /** Replaces the video, e.g. when no embed template is configured. */
  notice?: React.ReactNode;
  favorite?: boolean;
  onFavorite?: () => void;
  onToggleProxy?: () => void;
  onToggleSandbox?: () => void;
  onDelete?: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
  autoNext: boolean;
  onToggleAutoNext?: () => void;
  onEnded: () => void;
  onFailed: () => void;
  onPlaying: () => void;
  onPlayState: (playing: boolean) => void;
  onDuration: (seconds: number) => void;
  onToggleTheater: () => void;
  onExpand: () => void;
  onClose: () => void;
}

/**
 * One player for the whole app. Switching to the mini player only changes CSS: the element
 * stays in place, so playback never restarts.
 */
export default function Player({ ref, ...props }: Props) {
  const { source, mini, theater, playId, autoSkip, notice } = props;
  const frame = useRef<HTMLDivElement>(null);
  const controls = useRef<Controls | null>(null);
  const engineKey = source ? `${source.key}|${playId}|${source.useProxy}|${source.sandbox}` : "";
  const [failure, setFailure] = useState({ key: "", message: "" });
  const [attempt, setAttempt] = useState(0);
  const [confirming, setConfirming] = useState("");
  const [inspecting, setInspecting] = useState(false);
  const key = `${engineKey}|${attempt}`;
  const error = failure.key === key ? failure.message : "";
  const embed = source?.type === "iframe";
  const direct = source?.type === "hls" || source?.type === "mp4";

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else frame.current?.requestFullscreen().catch(() => {});
  }, []);

  useImperativeHandle(ref, () => ({ toggleMute: () => controls.current?.toggleMute(), togglePlay: () => controls.current?.togglePlay(), seek: (seconds) => controls.current?.seek(seconds), toggleFullscreen }), [toggleFullscreen]);

  const reload = () => setAttempt((n) => n + 1);

  if (!source && !notice) {
    if (mini) return null;
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 text-zinc-600">
        <Tv className="size-8" />
        <p className="label">No signal · Pick a feed or press S</p>
      </div>
    );
  }

  const engineProps = source && {
    source,
    onControls: (next: Controls | null) => {
      controls.current = next;
    },
    startFraction: props.startFraction,
    onEnded: props.onEnded,
    onPlaying: props.onPlaying,
    onPlayState: props.onPlayState,
    onDuration: props.onDuration,
    onError: (message: string) => {
      setFailure({ key, message });
      props.onFailed();
    },
  };

  return (
    <section
      aria-label="Player"
      className={
        mini
          ? "fixed right-4 bottom-4 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden border border-zinc-100 bg-zinc-950"
          : `flex min-w-0 flex-col md:min-h-0 md:flex-1 ${theater ? "min-h-0 flex-1" : "shrink-0"} phone-landscape:min-h-0 phone-landscape:flex-1`
      }
    >
      <div className={mini ? "" : `flex items-center justify-center md:min-h-0 md:flex-1 ${theater ? "min-h-0 flex-1 bg-black" : "md:p-4"} phone-landscape:min-h-0 phone-landscape:flex-1 phone-landscape:bg-black phone-landscape:p-0`}>
        <div
          ref={frame}
          className={`relative w-full overflow-hidden bg-black ${
            mini ? "aspect-video" : theater ? "h-full" : "aspect-video max-w-6xl border-zinc-700 max-md:border-b md:max-h-full md:border phone-landscape:aspect-auto phone-landscape:h-full phone-landscape:border-0"
          }`}
        >
          {notice ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 bg-zinc-950 p-6 text-center">{notice}</div>
          ) : source?.type === "youtube" ? (
            <YouTubeEngine key={key} {...engineProps!} />
          ) : embed ? (
            // Sandbox changes only apply on navigation; the key forces a fresh iframe.
            <EmbedEngine key={key} source={source!} />
          ) : (
            <VideoEngine key={key} {...engineProps!} />
          )}

          {error && !notice && (
            <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-zinc-950/95 p-4 text-center">
              {!mini && <AlertTriangle className="size-6 text-caution" />}
              <p className="max-w-sm text-sm text-zinc-300">{error}</p>
              <div className="flex flex-wrap justify-center gap-2">
                {source?.youtubeId && (
                  <a href={youtubeWatchUrl(source.youtubeId)} target="_blank" rel="noopener noreferrer" className={`${primaryButton} flex items-center gap-2 py-1.5`}>
                    <ExternalLink className="size-3.5" /> Open on YouTube
                  </a>
                )}
                <button onClick={reload} className={ghostButton}>Retry</button>
                {direct && !source!.useProxy && props.onToggleProxy && (
                  <button onClick={props.onToggleProxy} className={ghostButton}>Play through proxy</button>
                )}
                {props.onNext && <button onClick={props.onNext} className={ghostButton}>Skip</button>}
              </div>
              {autoSkip && props.onNext && <AutoSkip key={key} onSkip={props.onNext} />}
            </div>
          )}
        </div>
      </div>

      {mini ? (
        <div className="flex items-center gap-1 border-t border-zinc-800 py-1 pr-1 pl-3">
          <button onClick={props.onExpand} className="min-w-0 flex-1 truncate text-left text-xs text-zinc-300 hover:text-zinc-50">
            {source?.title}
          </button>
          <IconButton label="Expand player" onClick={props.onExpand}>
            <Maximize2 className="size-3.5" />
          </IconButton>
          <IconButton label="Close player" onClick={props.onClose}>
            <X className="size-3.5" />
          </IconButton>
        </div>
      ) : (
        <div className="flex flex-col gap-2 border-zinc-800 px-4 py-3 max-md:py-2 md:border-t phone-landscape:hidden">
          <div className="min-w-0">
            <h1 title={source?.title} className="line-clamp-2 font-semibold tracking-tight break-words text-zinc-50 max-md:text-base max-md:leading-snug md:text-xl">{source?.title ?? "Player"}</h1>
            <div className="label mt-1 truncate text-zinc-500">{props.subtitle}</div>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {props.extra}
            {props.onPrevious && (
              <IconButton label="Previous (↑)" onClick={props.onPrevious}>
                <SkipBack className="size-4" />
              </IconButton>
            )}
            {props.onNext && (
              <IconButton label="Next (↓)" onClick={props.onNext}>
                <SkipForward className="size-4" />
              </IconButton>
            )}
            {props.onToggleAutoNext && (
              <Toggle on={props.autoNext} onClick={props.onToggleAutoNext} title="Play the next item automatically when one ends">
                <Repeat className="size-3.5" /> Auto next
              </Toggle>
            )}
            {props.onFavorite && (
              <IconButton label={props.favorite ? "Remove favorite" : "Add to favorites"} pressed={props.favorite} onClick={props.onFavorite}>
                <Star className={`size-4 ${props.favorite ? "fill-signal text-signal" : ""}`} />
              </IconButton>
            )}
            <IconButton label="Reload" onClick={reload}>
              <RotateCw className="size-4" />
            </IconButton>
            {embed && props.onToggleSandbox && (
              <IconButton
                label={source!.sandbox ? "Sandbox on. Turn off only if this player needs it and you trust the site" : "Sandbox off. Turn on"}
                pressed={source!.sandbox}
                onClick={props.onToggleSandbox}
              >
                {source!.sandbox ? <Shield className="size-4" /> : <ShieldOff className="size-4 text-caution" />}
              </IconButton>
            )}
            {source?.type === "hls" && (
              <IconButton label={inspecting ? "Close stream inspector" : "Inspect stream"} pressed={inspecting} onClick={() => setInspecting(!inspecting)}>
                <Activity className="size-4" />
              </IconButton>
            )}
            {direct && props.onToggleProxy && (
              <IconButton label={source!.useProxy ? "Proxy on. Turn off" : "Play through proxy"} pressed={source!.useProxy} onClick={props.onToggleProxy}>
                <Waypoints className="size-4" />
              </IconButton>
            )}
            {source && (source.youtubeId || (embed && source.url)) && (
              // Some sites refuse to be embedded, so every embed can also be opened on its own.
              <a href={source.youtubeId ? youtubeWatchUrl(source.youtubeId) : source.url} target="_blank" rel="noopener noreferrer" title={source.youtubeId ? "Open on YouTube" : "Open in new tab"} aria-label={source.youtubeId ? "Open on YouTube" : "Open in new tab"} className="border border-transparent p-2 text-zinc-400 hover:border-zinc-100 hover:text-zinc-50">
                <ExternalLink className="size-4" />
              </a>
            )}
            {/* Phones have no room for theatre mode, and iPhones use the video's own fullscreen button. */}
            <span className="contents max-md:hidden">
            <Toggle on={theater} onClick={props.onToggleTheater} title={theater ? "Exit theatre mode (T or Esc)" : "Hide the sidebars (T)"}>
              <RectangleHorizontal className="size-3.5" /> {theater ? "Exit theatre" : "Theatre"}
            </Toggle>
            <IconButton label="Fullscreen (F)" onClick={toggleFullscreen}>
              <Maximize className="size-4" />
            </IconButton>
            </span>
            {props.onDelete &&
              (confirming === source?.key ? (
                <button autoFocus onClick={props.onDelete} onBlur={() => setConfirming("")} className="label ml-1 border border-signal px-3 py-2 text-signal hover:bg-signal hover:text-zinc-950">
                  Confirm delete
                </button>
              ) : (
                <IconButton label="Delete from library" onClick={() => setConfirming(source?.key ?? "")}>
                  <Trash2 className="size-4" />
                </IconButton>
              ))}
          </div>
        </div>
      )}
      {inspecting && !mini && !theater && source?.type === "hls" && <Inspector />}
    </section>
  );
}
