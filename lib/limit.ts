export function pool(max: number) {
  let active = 0;
  const waiting: (() => void)[] = [];
  return async function run<T>(task: () => Promise<T>): Promise<T> {
    if (active >= max) await new Promise<void>((resolve) => waiting.push(resolve));
    active++;
    try {
      return await task();
    } finally {
      active--;
      waiting.shift()?.();
    }
  };
}

/**
 * Runs at most four of these at once, process-wide.
 *
 * YouTube starts refusing connections when a few dozen are opened at once — which is what an
 * import of a hundred channels did — and every request after that fails with a connect timeout
 * until the burst clears. Self-hosting on a container with a plain NAT makes it worse. Capping the
 * concurrency costs a few seconds of import time and keeps the requests answering.
 */
export const limited = pool(4);

/**
 * Gives up on a task after {@code ms} and answers with the fallback. The task itself cannot be
 * cancelled, but one channel that never answers must not hold up the whole import.
 */
export async function within<T>(task: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
