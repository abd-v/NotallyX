// Journal for Android: the page's bridge to the phone (JournalAndroid, given by MainActivity). Absent elsewhere.
(() => {
  const A = window.JournalAndroid;
  if (!A) return;
  // each answer is JSON: {ok, v} or {ok:false, e}
  const call = (name, ...args) => new Promise((res, rej) => {
    let r;
    try { r = JSON.parse(A[name](...args)) } catch (x) { rej(x); return }
    if (r.ok) res(r.v); else rej(new Error(r.e || 'it did not work'));
  });
  // bytes cross as base64
  const b64 = (bytes) => { const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s) };
  const unb64 = (s) => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u.buffer };
  addEventListener('error', (e) => { try { A.log('error: ' + (e.message || e) + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno) } catch (x) {} });
  addEventListener('unhandledrejection', (e) => { try { A.log('rejection: ' + ((e.reason && (e.reason.stack || e.reason.message)) || e.reason)) } catch (x) {} });
  window.jHost = {
    mobile: true,
    load: () => call('load'),
    save: (text) => call('save', text),
    saveCanvas: (text) => call('saveCanvas', text),
    attach: (name, bytes) => call('attach', name, b64(bytes)),
    list: () => call('list'),
    read: (path) => call('read', path),
    write: (path, text) => call('write', path, text),
    readBytes: (path) => call('readBytes', path).then(unb64),
    mkdir: (path) => call('mkdir', path),
    rename: (from, to) => call('rename', from, to),
    trash: (path) => call('trash', path),
    addFont: (name, bytes) => call('addFont', name, b64(bytes)),
    // pictures and fonts in the journal's folder, served by the app
    fileSrc: (path) => 'https://journal.local/' + String(path).split('/').map(encodeURIComponent).join('/'),
    openUrl: (url) => A.openUrl(String(url)),
    exportZip: () => A.exportZip(),
    importFile: () => { try { localStorage.removeItem('journal.snap') } catch (x) {} A.importFile() },
    log: (msg) => { try { A.log(String(msg)) } catch (x) {} },
  };
  // 1.17.0: the phone writes the journal on a thread of its own and answers at once (the page waited for each write and
  // its flush to the disk); a write that fails says so here, and the next save writes it again
  window.jSaveFailed = (m) => { try { J.saved = null } catch (x) {} try { toast('Not saved: ' + m) } catch (x) {} };
  // 1.17.0: the opening's steps, for Settings › Opening times (jfast.js)
  if (A.timings) Object.assign(window.jHost, {
    timings: (json) => { try { A.timings(String(json)) } catch (x) {} },
    timingsList: () => { try { return String(A.timingsList() || '[]') } catch (x) { return '[]' } },
  });
  // 1.17.0: sync's reads and writes in the shared folder are done on a thread of the phone's, which says when (jHostDone):
  // done on the page's own, they held it (typing, scrolling) while the folder was read and written
  const waits = new Map(); let wid = 0;
  window.jHostDone = (id) => {
    const w = waits.get(id); if (!w) return; waits.delete(id);
    let r; try { r = JSON.parse(A.laterTake(id)) } catch (x) { w.rej(x); return }
    if (r.ok) w.res(r.v); else w.rej(new Error(r.e || 'it did not work'));
  };
  const later = (name, old, ...args) => {
    if (!A.syncLater) return call(old, ...args);
    return new Promise((res, rej) => {
      const id = ++wid; waits.set(id, { res, rej });
      try { A.syncLater(id, name, String(args[0] == null ? '' : args[0]), String(args[1] == null ? '' : args[1])) } catch (x) { waits.delete(id); rej(x) }
    });
  };
  // 1.11.0: the keyboard up for the cursor (opening where you go on writing)
  if (A.keyboard) window.jHost.keyboard = () => { try { A.keyboard() } catch (x) {} };
  // 1.13.0: the journal is in place; the phone's opening cover (its splash) fades into it
  if (A.ready) window.jHost.ready = () => { try { A.ready() } catch (x) {} };
  // 1.16.0: the keyboard down, the cursor kept (the bar's keyboard button, the cursor pad); the cursor pad's copy and paste
  if (A.keyboardHide) window.jHost.keyboardHide = () => { try { A.keyboardHide() } catch (x) {} };
  // 1.22.1: how much of the page's bottom the keyboard covers now (-1: not known, or the page is made shorter for it)
  if (A.kbNow) window.jHost.kbNow = () => { try { return A.kbNow() } catch (x) { return -1 } };
  // 1.21.0: how tall the page is with the keyboard down (0: not known)
  if (A.fullHeight) window.jHost.fullHeight = () => { try { return A.fullHeight() / (window.devicePixelRatio || 1) } catch (x) { return 0 } };
  if (A.copyText) Object.assign(window.jHost, {
    copyText: (t) => { try { A.copyText(String(t)) } catch (x) {} },
    pasteText: () => { try { return Promise.resolve(String(A.pasteText() || '')) } catch (x) { return Promise.resolve('') } },
  });
  // a transcript made on the PC, brought in as a page (Vault.kt bringInTranscript; the page hears back through jTrIn)
  if (A.importTranscript) Object.assign(window.jHost, {
    importTranscript: () => { try { A.importTranscript() } catch (x) {} },
    keepAwake: (on) => { try { A.keepAwake(!!on) } catch (x) {} },
  });
  // 1.9.0: the folder Syncthing shares with the PC (Sync.kt; the sync itself is jsync.js). The folder picker answers later,
  // through jSyncPicked.
  if (A.syncInfo) {
    let picked = null;
    window.jSyncPicked = (info) => { const r = picked; picked = null; if (r) r(info); else if (window.jSyncChanged) window.jSyncChanged() };
    window.jHost.sync = {
      info: () => call('syncInfo'),
      pick: () => new Promise((res) => { picked = res; A.syncPick() }),
      on: () => window.jHost.sync.pick(),
      off: () => call('syncOff'),
      ls: (dir) => later('ls', 'syncLs', String(dir || '')),
      read: (name) => later('read', 'syncRead', String(name)),
      write: (name, text) => later('write', 'syncWrite', String(name), String(text)),
      put: (path, name) => later('put', 'syncPut', String(path), String(name)),
      take: (name, path) => later('take', 'syncTake', String(name), String(path)),
      del: (name) => later('del', 'syncDel', String(name)),
    };
  }
  // a transcript's audio, played by the phone (AuService.kt): on with the screen off and in other apps; it tells the page
  // what it does through window.jAu
  if (A.auOpen) window.jHost.au = {
    state: () => { try { return JSON.parse(A.auState()) } catch (x) { return { path: null } } },
    pos: (path) => { try { const v = +A.auPos(String(path)); return isFinite(v) ? v : -1 } catch (x) { return -1 } },
    open: (path, page, title, sub, ms, play) => { try { A.auOpen(String(path), String(page), String(title), String(sub), +ms || 0, !!play) } catch (x) {} },
    play: () => { try { A.auPlay() } catch (x) {} },
    pause: () => { try { A.auPause() } catch (x) {} },
    seek: (ms) => { try { A.auSeek(+ms || 0) } catch (x) {} },
    rate: (r) => { try { A.auRate(+r || 1) } catch (x) {} },
    close: () => { try { A.auClose() } catch (x) {} },
  };
  // 1.12.0: pictures, videos and voice notes (Media.kt; the page's side is jmedia.js). The gallery, the clipboard and the
  // recorder answer later, through jMediaIn, jMediaInfo and jRec.
  if (A.mediaPick) window.jHost.media = {
    pick: () => { try { A.mediaPick() } catch (x) {} },
    clipHas: () => { try { return !!A.mediaClipHas() } catch (x) { return false } },
    clipIn: () => { try { A.mediaClipIn() } catch (x) {} },
    info: (path) => { try { A.mediaInfo(String(path)) } catch (x) {} },
    play: (path, title) => { try { A.mediaPlay(String(path), String(title || '')) } catch (x) {} },
    recStart: () => { try { A.recStart() } catch (x) {} },
    recStop: (keep) => { try { A.recStop(!!keep) } catch (x) {} },
    recLevel: () => { try { return +A.recLevel() || 0 } catch (x) { return 0 } },
  };
  // the clipboard page: everything copied, kept by the phone (Clips.kt)
  if (A.clipList) Object.assign(window.jHost, {
    clipList: () => call('clipList'),
    clipCopy: (id) => call('clipCopy', String(id)),
    clipDelete: (id) => call('clipDelete', String(id)),
    clipRestore: (item) => call('clipRestore', String(item)),
    clipState: () => call('clipState'),
    clipSetup: () => A.clipSetup(),
    clipAppInfo: () => A.clipAppInfo(),
  });
})();
