/**
 * The link with Lulu, the desktop pet. The open dashboard reports what's on and collects any
 * command she has left. Held in memory: it only matters while the app is running.
 */
export const COMMANDS = ["open", "tune", "break"] as const;
export type Command = (typeof COMMANDS)[number];

interface State {
  title?: string;
  /** Last time a dashboard tab checked in. */
  seen: number;
  command?: { name: Command; at: number };
}

const store = globalThis as unknown as { remote?: State };
const state = () => (store.remote ??= { seen: 0 });

// Browsers slow a quiet background tab's timers to about once a minute. A closed tab says goodbye.
const isOpen = () => Date.now() - state().seen < 90_000;

export const nowPlaying = () => (isOpen() && state().title ? { title: state().title } : null);

export function checkIn(title: string | undefined): Command | undefined {
  const s = state();
  s.seen = Date.now();
  s.title = title;
  const { command } = s;
  s.command = undefined;
  // A command nobody collected in time is stale.
  return command && Date.now() - command.at < 90_000 ? command.name : undefined;
}

export function goodbye() {
  const s = state();
  s.seen = 0;
  s.title = undefined;
}

export function sendCommand(name: Command) {
  state().command = { name, at: Date.now() };
  return { open: isOpen() };
}
