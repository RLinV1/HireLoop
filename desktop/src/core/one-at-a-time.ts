// A task that runs one at a time, such as the tray's look at the
// applications list. A call while it runs doesn't start a second run and
// isn't dropped either: the task runs once more when the current run ends,
// so what it shows is never older than the last call (a swipe, a sign-in).

export function oneAtATime(task: () => Promise<void>): () => Promise<void> {
  let running: Promise<void> | null = null;
  let again = false;
  return () => {
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      try {
        do {
          again = false;
          try {
            await task();
          } catch (e) {
            // A failed run still gives way to the one asked for meanwhile.
            if (!again) throw e;
          }
        } while (again);
      } finally {
        running = null;
      }
    })();
    return running;
  };
}
