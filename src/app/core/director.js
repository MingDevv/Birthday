/** Runs chapters in order; a goTo while busy returns the in-flight run. */
export function createDirector({ chapters, ctx, onChapter = () => {} }) {
  let current = 0;
  let running = null;

  async function runFrom(n) {
    for (const chapter of chapters.filter((c) => c.id >= n).sort((a, b) => a.id - b.id)) {
      current = chapter.id;
      try { onChapter(chapter.id, chapters.length); } catch { /* cosmetic only */ }
      try {
        await chapter.run(ctx);
      } catch (err) {
        console.error(`chapter ${chapter.id} failed; continuing`, err);
      } finally {
        try { chapter.dispose?.(); } catch (err) { console.error(err); }
      }
      if (running?.single) break;
    }
  }

  function launch(n, single) {
    if (running) return running.promise;
    running = { single };
    running.promise = runFrom(n).finally(() => { running = null; });
    return running.promise;
  }

  return {
    start: (from = 1) => launch(from, false),
    goTo: (n) => launch(n, true),
    get current() { return current; },
    get busy() { return running !== null; }
  };
}
