let active = 0;
const waiting: (() => void)[] = [];

const MAX = 4;

/**
 * Runs at most four of these at once.
 *
 * YouTube starts refusing connections when a few dozen are opened at once — which is what an
 * import of a hundred channels did — and every request after that fails with a connect timeout
 * until the burst clears. Self-hosting on a container with a plain NAT makes it worse. Capping the
 * concurrency costs a few seconds of import time and keeps the requests answering.
 */
export async function limited<T>(task: () => Promise<T>): Promise<T> {
  if (active >= MAX) await new Promise<void>((resolve) => waiting.push(resolve));
  active++;
  try {
    return await task();
  } finally {
    active--;
    waiting.shift()?.();
  }
}
