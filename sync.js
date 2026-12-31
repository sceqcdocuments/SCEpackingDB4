/* Southern Coast Exports (Pvt) Ltd - Offline-First Cloud Sync (MongoDB Atlas via Backend API) */
(function () {
  'use strict';

  const CONFIG_KEY = 'sce_cloud_sync_config_v1';
  const DIRTY_KEY = 'sce_cloud_sync_dirty_v1';
  const SYNC_TABLES = [
    'users',
    'categories',
    'suppliers',
    'items',
    'purchaseOrders',
    'grns',
    'grnItems',
    'inspections',
    'issues',
    'issueItems',
    'adjustments',
    'settings'
  ];

  let syncing = false;
  let autoTimer = null;
  let hooksInstalled = false;
  let suppressingHooks = false;

  function loadConfig() {
    try {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          apiUrl: String(parsed.apiUrl || '').trim().replace(/\/+$/, ''),
          apiKey: String(parsed.apiKey || '').trim(),
          autoSync: parsed.autoSync !== false,
          lastSyncAt: parsed.lastSyncAt || ''
        };
      }
    } catch (_) {
      // Ignore parse error
    }
    return { apiUrl: '', apiKey: '', autoSync: true, lastSyncAt: '' };
  }

  function saveConfig(next) {
    const clean = {
      apiUrl: String(next.apiUrl || '').trim().replace(/\/+$/, ''),
      apiKey: String(next.apiKey || '').trim(),
      autoSync: next.autoSync !== false,
      lastSyncAt: next.lastSyncAt || ''
    };
    localStorage.setItem(CONFIG_KEY, JSON.stringify(clean));
    updateBadge();
    return clean;
  }

  function isConfigured() {
    const cfg = loadConfig();
    return Boolean(cfg.apiUrl && /^https?:\/\//i.test(cfg.apiUrl));
  }

  function isDirty() {
    return localStorage.getItem(DIRTY_KEY) === '1';
  }

  function setDirty(val) {
    if (val) localStorage.setItem(DIRTY_KEY, '1');
    else localStorage.removeItem(DIRTY_KEY);
    updateBadge();
  }

  function updateBadge(state = null, customText = null) {
    const badge = document.getElementById('online-badge');
    if (!badge) return;
    const configured = isConfigured();
    const online = navigator.onLine;
    const dirty = isDirty();

    let style = 'bg-emerald-50 border-emerald-200 text-emerald-700';
    let dot = 'bg-emerald-500';
    let label = 'Local DB';

    if (state === 'syncing') {
      style = 'bg-sky-50 border-sky-200 text-sky-800';
      dot = 'bg-sky-500 animate-pulse';
      label = customText || 'Syncing...';
    } else if (state === 'error') {
      style = 'bg-rose-50 border-rose-200 text-rose-700';
      dot = 'bg-rose-500';
      label = customText || 'Sync Error';
    } else if (!online) {
      style = 'bg-amber-50 border-amber-300 text-amber-800';
      dot = 'bg-amber-500';
      label = dirty ? 'Offline (Pending)' : 'Offline Mode';
    } else if (!configured) {
      style = 'bg-emerald-50 border-emerald-200 text-emerald-700';
      dot = 'bg-emerald-500';
      label = 'Local DB';
    } else if (dirty) {
      style = 'bg-amber-50 border-amber-300 text-amber-800';
      dot = 'bg-amber-500';
      label = 'Pending Sync';
    } else {
      style = 'bg-emerald-50 border-emerald-200 text-emerald-700';
      dot = 'bg-emerald-500';
      label = 'Cloud Synced';
    }

    badge.className = `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold transition ${style}`;
    badge.title = configured
      ? `Click to sync with MongoDB Atlas cloud${loadConfig().lastSyncAt ? ` (Last: ${new Date(loadConfig().lastSyncAt).toLocaleString()})` : ''}`
      : 'Running offline in Local IndexedDB. Configure MongoDB Cloud Sync in Settings (Admin).';
    badge.innerHTML = `<span class="w-2 h-2 rounded-full ${dot}"></span><span class="hidden sm:inline">${window.Utils.esc(label)}</span>`;
  }

  function buildHeaders(apiKey) {
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers['X-Sync-Key'] = apiKey;
    return headers;
  }

  async function apiFetch(path, { method = 'GET', body = null, apiUrl = null, apiKey = null } = {}) {
    const cfg = loadConfig();
    const base = String(apiUrl !== null ? apiUrl : cfg.apiUrl).trim().replace(/\/+$/, '');
    const key = String(apiKey !== null ? apiKey : cfg.apiKey).trim();
    if (!base) throw new Error('Cloud Sync API URL is not configured.');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const resp = await fetch(`${base}${path}`, {
        method,
        headers: buildHeaders(key),
        body: body !== null ? JSON.stringify(body) : undefined,
        signal: controller.signal
      });
      const text = await resp.text();
      let data = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch (_) {
        data = { error: text };
      }
      if (!resp.ok) {
        throw new Error(data.error || `Server error (${resp.status})`);
      }
      return data;
    } catch (err) {
      if (err.name === 'AbortError') {
        throw new Error('Cloud server timed out. If using a free host, wait 30s for it to wake up and try again.');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async function dumpAllTables() {
    const data = {};
    for (const name of SYNC_TABLES) {
      data[name] = await window.db.table(name).toArray();
    }
    return data;
  }

  async function applyRemoteSnapshot(remoteData) {
    suppressingHooks = true;
    try {
      const tables = SYNC_TABLES.map((name) => window.db.table(name));
      await window.db.transaction('rw', tables, async () => {
        for (const name of SYNC_TABLES) {
          const rows = remoteData[name];
          if (Array.isArray(rows)) {
            const tbl = window.db.table(name);
            await tbl.clear();
            if (rows.length > 0) {
              await tbl.bulkPut(rows);
            }
          }
        }
      });
    } finally {
      suppressingHooks = false;
    }
  }

  function installDbHooks() {
    if (hooksInstalled || !window.db) return;
    hooksInstalled = true;
    for (const name of SYNC_TABLES) {
      const tbl = window.db.table(name);
      tbl.hook('creating', () => {
        if (!suppressingHooks) setDirty(true);
      });
      tbl.hook('updating', () => {
        if (!suppressingHooks) setDirty(true);
      });
      tbl.hook('deleting', () => {
        if (!suppressingHooks) setDirty(true);
      });
    }
  }

  const CloudSync = {
    SYNC_TABLES,
    loadConfig,
    saveConfig,
    isConfigured,
    isDirty,
    updateBadge,

    async testConnection(apiUrl = null, apiKey = null) {
      const data = await apiFetch('/api/health', { method: 'GET', apiUrl, apiKey });
      return data;
    },

    async pushAll({ silent = false } = {}) {
      if (!isConfigured()) {
        if (!silent) window.Utils.toast('Configure Cloud Sync API URL in Settings first.', 'warning');
        return false;
      }
      if (!navigator.onLine) {
        updateBadge();
        if (!silent) window.Utils.toast('You are offline. Changes will sync when internet returns.', 'warning');
        return false;
      }
      if (syncing) return false;
      syncing = true;
      updateBadge('syncing', 'Pushing...');
      try {
        const data = await dumpAllTables();
        const res = await apiFetch('/api/sync/push', {
          method: 'POST',
          body: {
            app: 'SouthernCoastPackingDB',
            pushedAt: new Date().toISOString(),
            data
          }
        });
        const cfg = loadConfig();
        saveConfig({ ...cfg, lastSyncAt: res.syncedAt || new Date().toISOString() });
        setDirty(false);
        updateBadge();
        if (!silent) window.Utils.toast('Local data pushed to MongoDB Atlas successfully.', 'success');
        return true;
      } catch (err) {
        updateBadge('error');
        if (!silent) window.Utils.toast(`Push failed: ${err.message}`, 'error', 5000);
        return false;
      } finally {
        syncing = false;
      }
    },

    async pullAll({ silent = false, reloadView = true } = {}) {
      if (!isConfigured()) {
        if (!silent) window.Utils.toast('Configure Cloud Sync API URL in Settings first.', 'warning');
        return false;
      }
      if (!navigator.onLine) {
        updateBadge();
        if (!silent) window.Utils.toast('You are offline. Using local IndexedDB copy.', 'warning');
        return false;
      }
      if (syncing) return false;
      syncing = true;
      updateBadge('syncing', 'Pulling...');
      try {
        const res = await apiFetch('/api/sync/pull', { method: 'GET' });
        if (!res || !res.data || typeof res.data !== 'object') {
          throw new Error('Invalid response from sync server.');
        }
        const remoteHasAnyData = Object.values(res.data).some((arr) => Array.isArray(arr) && arr.length > 0);
        if (!remoteHasAnyData) {
          if (!silent) window.Utils.toast('Cloud database is empty. Use "Push Local → Cloud" first.', 'info', 4000);
          updateBadge();
          return false;
        }
        await applyRemoteSnapshot(res.data);
        const cfg = loadConfig();
        saveConfig({ ...cfg, lastSyncAt: res.syncedAt || new Date().toISOString() });
        setDirty(false);
        updateBadge();
        if (window.Auth && window.Auth.getSession()) {
          await window.Auth.restoreSession();
          window.App?.updateUserUI?.();
        }
        if (reloadView && window.App && document.getElementById('app-shell') && !document.getElementById('app-shell').classList.contains('hidden')) {
          const activeBtn = document.querySelector('#sidebar-nav .nav-item.active');
          if (activeBtn && activeBtn.dataset.route) {
            window.App.navigate(activeBtn.dataset.route);
          }
        }
        if (!silent) window.Utils.toast('Latest data pulled from MongoDB Atlas.', 'success');
        return true;
      } catch (err) {
        updateBadge('error');
        if (!silent) window.Utils.toast(`Pull failed: ${err.message}`, 'error', 5000);
        return false;
      } finally {
        syncing = false;
      }
    },

    /**
     * Smart sync: if local has pending offline edits, push them to MongoDB Atlas;
     * otherwise pull the latest snapshot from MongoDB Atlas.
     */
    async syncNow({ silent = false } = {}) {
      if (!isConfigured() || !navigator.onLine) {
        updateBadge();
        if (!silent && !navigator.onLine) {
          window.Utils.toast('Offline — working on Local DB. Sync resumes automatically online.', 'info');
        }
        return false;
      }
      if (isDirty()) {
        return this.pushAll({ silent });
      }
      return this.pullAll({ silent });
    },

    init() {
      installDbHooks();
      updateBadge();

      window.addEventListener('online', () => {
        updateBadge();
        if (isConfigured() && loadConfig().autoSync) {
          this.syncNow({ silent: true });
        }
      });
      window.addEventListener('offline', () => updateBadge());

      // Clicking the status badge triggers manual sync if configured
      document.getElementById('online-badge')?.addEventListener('click', () => {
        if (isConfigured()) {
          this.syncNow({ silent: false });
        } else {
          window.Utils.toast('Running in Offline Local DB mode. Admins can enable MongoDB Cloud Sync in Settings.', 'info', 3500);
        }
      });

      // Gentle background push when local edits occur and autoSync is on
      if (autoTimer) clearInterval(autoTimer);
      autoTimer = setInterval(() => {
        if (navigator.onLine && isConfigured() && loadConfig().autoSync && isDirty() && !syncing) {
          this.pushAll({ silent: true });
        }
      }, 30000);
    }
  };

  window.CloudSync = CloudSync;
})();
