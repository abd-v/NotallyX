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
      ls: (dir) => call('syncLs', String(dir || '')),
      read: (name) => call('syncRead', String(name)),
      write: (name, text) => call('syncWrite', String(name), String(text)),
      put: (path, name) => call('syncPut', String(path), String(name)),
      take: (name, path) => call('syncTake', String(name), String(path)),
      del: (name) => call('syncDel', String(name)),
    };
  }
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
