/** What hls.js is doing right now, collected for the inspector panel. */
export interface HlsLog {
  manifest?: { url: string; text: string; headers: string };
  playlist?: { url: string; text: string; live: boolean; segments: number; targetSeconds: number; loads: number };
  levels: { height: number; bitrate: number; codecs: string }[];
  level: number;
  segments: { n: number; name: string; level: number; bytes: number; ms: number }[];
  errors: { n: number; text: string }[];
}

const EMPTY: HlsLog = { levels: [], level: -1, segments: [], errors: [] };

let state = EMPTY;
const listeners = new Set<() => void>();

export const hlsLog = {
  get: () => state,
  empty: () => EMPTY,
  reset: () => hlsLog.update(() => EMPTY),
  update(change: (current: HlsLog) => HlsLog) {
    state = change(state);
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};
