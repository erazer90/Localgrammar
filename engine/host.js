// Owns the proofreading worker for the offscreen document (Chromium) and the
// persistent background page (Firefox). Only the running check may time out
// the worker. Time spent waiting in the queue must not restart a healthy
// worker or reload the dictionaries.
const MAX_WAITING = 8;

export function createEngineHost({ idleMinutes = 15 } = {}) {
  const waiting = [];
  let worker;
  let active;
  let idleTimer;
  let nextId = 0;
  let idleMs = idleMinutes * 60_000;
  const warmed = new Set();

  function complete(entry, result = null) {
    clearTimeout(entry.timer);
    entry.resolve(result);
  }

  function stopWorker() {
    clearTimeout(idleTimer);
    worker?.terminate();
    worker = undefined;
    warmed.clear();
    if (active) complete(active);
    active = undefined;
    for (const entry of waiting.splice(0)) complete(entry);
  }

  function getWorker() {
    if (worker) return worker;
    const target = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
    const onError = () => {
      if (worker === target) stopWorker();
    };
    target.addEventListener("error", onError);
    target.addEventListener("messageerror", onError);
    target.addEventListener("message", ({ data: { id, result } }) => {
      if (worker !== target || active?.id !== id) return;
      complete(active, result ?? null);
      active = undefined;
      dispatch();
    });
    worker = target;
    return worker;
  }

  function dispatch() {
    if (active) return;
    const entry = waiting.shift();
    if (!entry) {
      // Terminating the worker is the only way to return WASM memory.
      idleTimer = setTimeout(stopWorker, idleMs);
      return;
    }
    clearTimeout(entry.timer);
    active = entry;
    // Compiling WASM and loading the initial language pack cost extra time.
    entry.timer = setTimeout(stopWorker, worker ? 45_000 : 120_000);
    try {
      getWorker().postMessage({ id: entry.id, ...entry.payload });
    } catch {
      stopWorker();
    }
  }

  function run(payload) {
    return new Promise(resolve => {
      if (waiting.length >= MAX_WAITING) {
        resolve(null);
        return;
      }
      clearTimeout(idleTimer);
      const entry = { id: ++nextId, payload, resolve };
      entry.timer = setTimeout(() => {
        waiting.splice(waiting.indexOf(entry), 1);
        complete(entry);
      }, 30_000);
      waiting.push(entry);
      dispatch();
    });
  }

  return {
    check: run,
    // Load the language engine ahead of the first check, e.g. when a text
    // field receives focus. Repeated requests are ignored.
    warm(payload) {
      const key = payload.preference;
      if (warmed.has(key) || waiting.length) return Promise.resolve(null);
      warmed.add(key);
      return run({ ...payload, warm: true });
    },
    setIdleMinutes(minutes) {
      idleMs = Math.min(Math.max(minutes, 1), 480) * 60_000;
    }
  };
}
