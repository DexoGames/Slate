// A site's saved progress. It lives in this browser, so it works signed out and
// offline, and is kept in step with the account whenever someone is signed in.
// Each doc is { key: { ..., t: <ms timestamp> } } and the newest t wins, as in merge_save.
// Edit this in the Accounts project: the copies in each site are overwritten by its build.
const WAIT = 800;

/**
 * Options:
 *   app    the site's name in the database
 *   docs   the names of its docs
 *   rank   { doc: entry => number }, for docs where the furthest along should win, not the newest
 */
export function createSaves({ app, docs, rank = {}, account = () => import("./dexo-account.js") }) {
  const at = name => `${app}:${name}`, watchers = new Set();
  const tell = () => { for (const fn of [...watchers]) fn(); };
  const item = name => { try { return localStorage.getItem(at(name)); } catch { return null; } };
  const setItem = (name, text) => { try { localStorage.setItem(at(name), text); } catch { /* private mode, or full */ } };
  const get = doc => { try { return JSON.parse(item("saves:" + doc)) ?? {}; } catch { return {}; } };
  const keep = (doc, all) => setItem("saves:" + doc, JSON.stringify(all));

  function put(doc, key, value) {
    const all = get(doc), { t = 0, ...old } = all[key] ?? {};
    if (t && JSON.stringify(old) === JSON.stringify(value)) return;
    all[key] = { ...value, t: Math.max(Date.now(), t + 1) };
    keep(doc, all); tell();
    clearTimeout(timer); timer = setTimeout(push, WAIT);
  }

  // Totals that can't be merged are kept per browser, and added up when read.
  const device = () => { const id = item("device") ?? Math.random().toString(36).slice(2, 10); setItem("device", id); return id; };
  const mine = name => `${device()}.${name}`;
  const everyDevice = (doc, name) => Object.entries(get(doc)).filter(([key]) => key.endsWith("." + name)).map(([, entry]) => entry);

  function merge(doc, got) {
    const all = get(doc), before = JSON.stringify(all), of = rank[doc] ?? (() => 0);
    for (const key in got) {
      const a = all[key], b = got[key], ahead = a ? of(b) - of(a) : 1;
      if (ahead > 0 || (ahead === 0 && b.t > a.t)) all[key] = b;
      else if (ahead < 0 && b.t >= a.t) a.t = b.t + 1; // mine is further along, so it has to win on the server too
    }
    if (JSON.stringify(all) === before) return false;
    keep(doc, all); return true;
  }

  /* ---------- account ---------- */
  let module, who = null, seen = null, timer; // seen: what the server has, once we've asked

  async function pull() {
    const me = who; let got;
    if (!me) return;
    try { got = await module.rpc("load_saves", { app_name: app }) ?? {}; } catch { return; } // offline: try again later
    if (who !== me) return;
    let changed = false;
    const owner = item("owner");
    if (owner && owner !== me) { // progress left here by someone else, which is safe in their account
      for (const doc of docs) keep(doc, {});
      try { localStorage.removeItem(at("device")); } catch { /* nothing kept */ }
      changed = true;
    }
    setItem("owner", me);
    for (const doc of docs) if (merge(doc, got[doc] ?? {})) changed = true;
    seen = got;
    if (changed) tell();
    await push();
  }

  async function push() {
    clearTimeout(timer);
    const me = who;
    if (!me || !seen) return;
    for (const doc of docs) {
      const known = seen[doc] ?? {}, entries = Object.fromEntries(Object.entries(get(doc)).filter(([key, e]) => e.t > (known[key]?.t ?? 0)));
      if (!Object.keys(entries).length) continue;
      try { await module.rpc("merge_save", { app_name: app, doc_name: doc, entries }); } catch { continue; } // sent again next time
      if (who !== me) return;
      seen[doc] = { ...seen[doc], ...entries };
    }
  }

  /** Starts following the account. Call once. */
  async function start() {
    try { module = await account(); } catch { return; }
    if (!module.configured) return;
    module.onUser(player => {
      const id = player?.id ?? null;
      if (id === who) return;
      who = id; seen = null; void pull();
    });
    document.addEventListener("visibilitychange", () => void (document.hidden ? push() : pull()));
  }

  return { get, put, mine, everyDevice, start, onChange: fn => { watchers.add(fn); return () => { watchers.delete(fn); }; } };
}
