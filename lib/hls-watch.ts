import Hls from "hls.js";
import { hlsLog } from "./hls-log";

/** The raw playlist and response headers, when hls.js loaded it with XMLHttpRequest. */
function response(details: unknown) {
  if (typeof XMLHttpRequest === "undefined" || !(details instanceof XMLHttpRequest)) return { text: "", headers: "" };
  const isText = details.responseType === "" || details.responseType === "text";
  return { text: isText ? details.responseText.slice(0, 20_000) : "", headers: details.getAllResponseHeaders() };
}

/** Records one player's activity. Call before loadSource. */
export function watchHls(hls: Hls) {
  hlsLog.reset();
  let count = 0;
  hls.on(Hls.Events.MANIFEST_LOADED, (_, data) => {
    hlsLog.update((s) => ({ ...s, manifest: { url: data.url, ...response(data.networkDetails) } }));
  });
  hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
    const levels = data.levels.map((l) => ({ height: l.height, bitrate: l.bitrate, codecs: l.codecSet ?? "" }));
    hlsLog.update((s) => ({ ...s, levels }));
  });
  hls.on(Hls.Events.LEVEL_SWITCHED, (_, data) => hlsLog.update((s) => ({ ...s, level: data.level })));
  hls.on(Hls.Events.LEVEL_LOADED, (_, data) => {
    const { url, live, fragments, targetduration } = data.details;
    const { text } = response(data.networkDetails);
    hlsLog.update((s) => ({
      ...s,
      playlist: { url, text, live, segments: fragments.length, targetSeconds: targetduration, loads: (s.playlist?.loads ?? 0) + 1 },
    }));
  });
  hls.on(Hls.Events.FRAG_LOADED, (_, { frag }) => {
    const row = {
      n: ++count,
      name: frag.relurl?.split("?")[0].split("/").pop() ?? String(frag.sn),
      level: frag.level,
      bytes: frag.stats.total,
      ms: Math.round(frag.stats.loading.end - frag.stats.loading.start),
    };
    hlsLog.update((s) => ({ ...s, segments: [row, ...s.segments].slice(0, 50) }));
  });
  hls.on(Hls.Events.ERROR, (_, data) => {
    const status = data.response?.code;
    const text = `${data.fatal ? "Fatal" : "Recovered"}: ${data.details}${
      status ? ` (HTTP ${status})` : data.type === Hls.ErrorTypes.NETWORK_ERROR ? " (no response: often CORS, or the host is down)" : ""
    }`;
    hlsLog.update((s) => ({ ...s, errors: [{ n: ++count, text }, ...s.errors].slice(0, 20) }));
  });
}
