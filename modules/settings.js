/* Southern Coast Exports (Pvt) Ltd - Editable Document Control Settings & Backup */
(function () {
  'use strict';

  window.Modules = window.Modules || {};

  window.Modules.settings = {
    title: 'Settings & Document Control',
    subtitle: 'Edit printable document control metadata and manage offline database backups',
    adminOnly: true,

    async render(container) {
      if (!window.Auth.isAdmin()) {
        container.innerHTML = `
          <div class="bg-white rounded-2xl border border-rose-200 p-8 text-center">
            <h3 class="text-lg font-bold text-rose-700">Access Restricted</h3>
            <p class="text-sm text-slate-600 mt-1">Only Administrators can modify document control settings and database backups.</p>
          </div>`;
        return;
      }

      const e = window.Utils.esc;
      const [grnMeta, inspMeta, issueMeta, counts] = await Promise.all([
        window.DBHelper.getDocSettings('grn'),
        window.DBHelper.getDocSettings('inspection'),
        window.DBHelper.getDocSettings('issue'),
        window.DBHelper.getDataCounts()
      ]);
      const totalTx = counts.pos + counts.grns + counts.inspections + counts.issues + counts.adjustments;
      const syncCfg = window.CloudSync ? window.CloudSync.loadConfig() : { apiUrl: '', apiKey: '', autoSync: true, lastSyncAt: '' };
      const syncPending = window.CloudSync && window.CloudSync.isDirty();

      const renderMetaCard = (key, title, subtitle, meta) => `
        <form data-meta-form="${key}" class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h4 class="font-bold text-[#0b3c4d]">${title}</h4>
              <p class="text-xs text-slate-500">${subtitle}</p>
            </div>
            <button type="button" data-meta-reset="${key}" class="btn-secondary text-xs py-1.5 px-3">Reset Defaults</button>
          </div>
          <div class="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label class="sce-label">Document Ref</label>
              <input name="documentRef" type="text" class="sce-input" value="${e(meta.documentRef)}">
            </div>
            <div>
              <label class="sce-label">Issue No.</label>
              <input name="issueNo" type="text" class="sce-input" value="${e(meta.issueNo)}">
            </div>
            <div>
              <label class="sce-label">Issued Date</label>
              <input name="issuedDate" type="text" class="sce-input" value="${e(meta.issuedDate)}">
            </div>
            <div>
              <label class="sce-label">Revision No.</label>
              <input name="revisionNo" type="text" class="sce-input" value="${e(meta.revisionNo)}">
            </div>
            <div>
              <label class="sce-label">Revised Date</label>
              <input name="revisedDate" type="text" class="sce-input" value="${e(meta.revisedDate)}" placeholder="(blank)">
            </div>
            <div>
              <label class="sce-label">Approved By</label>
              <input name="approvedBy" type="text" class="sce-input" value="${e(meta.approvedBy)}">
            </div>
          </div>
          <div class="px-5 py-3 bg-slate-50/60 border-t border-slate-100 flex justify-end">
            <button type="submit" class="btn-primary text-xs px-5">Save Changes</button>
          </div>
        </form>
      `;

      container.innerHTML = `
        <div class="space-y-5 mb-6">
          ${renderMetaCard('grn', 'A. GRN Receipts', 'Header document control block printed on A4 Goods Received Notes', grnMeta)}
          ${renderMetaCard('inspection', 'B. Packing Material Inspection Report — Footer', 'Footer document control block printed on A4 Inspection Reports', inspMeta)}
          ${renderMetaCard('issue', 'C. Shipment Issue Note', 'Header document control block printed on A4 Shipment Issue Notes', issueMeta)}
        </div>

        <!-- Online Cloud Sync (MongoDB Atlas via Secure Backend API) -->
        <div class="bg-white rounded-2xl border-2 border-sky-200 shadow-sm overflow-hidden mb-6">
          <div class="px-5 py-3.5 bg-sky-50 border-b border-sky-200 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h4 class="font-extrabold text-[#0b3c4d]">Online Cloud Sync (MongoDB Atlas)</h4>
              <p class="text-xs text-slate-600">Works 100% offline in Local DB and syncs to MongoDB Atlas when connected to the included <code>server/</code> API.</p>
            </div>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
              !syncCfg.apiUrl
                ? 'bg-slate-200 text-slate-700'
                : syncPending
                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
            }">
              ${!syncCfg.apiUrl ? 'Offline Local Only' : syncPending ? 'Pending Push' : 'Configured'}
            </span>
          </div>
          <form id="sync-config-form" class="p-5 space-y-4">
            <div class="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[11px] text-amber-900 leading-relaxed">
              <strong>Security note:</strong> Never enter a <code>mongodb+srv://</code> password in the browser or GitHub repo. Deploy <code>server/</code> (see <strong>DEPLOY_GUIDE.md</strong>) with your MongoDB URI as a secret server environment variable, then paste your HTTPS API URL and Sync Key below.
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div class="flex items-center justify-between mb-1">
                  <label class="sce-label !mb-0" for="sync-api-url">Sync API URL</label>
                  <button type="button" id="sync-use-origin-btn" class="text-[11px] font-bold text-sky-700 hover:underline">Use This Site URL</button>
                </div>
                <input id="sync-api-url" type="url" class="sce-input" value="${e(syncCfg.apiUrl)}" placeholder="https://your-project.vercel.app">
              </div>
              <div>
                <label class="sce-label" for="sync-api-key">Sync API Key (X-Sync-Key)</label>
                <input id="sync-api-key" type="password" class="sce-input" value="${e(syncCfg.apiKey)}" placeholder="Same SYNC_API_KEY set on server">
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-3">
              <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                <input id="sync-auto-toggle" type="checkbox" class="accent-[#0e6f8c]" ${syncCfg.autoSync !== false ? 'checked' : ''}>
                Enable Auto-Sync when online
              </label>
              <div id="sync-last-info" class="text-[11px] text-slate-500">
                ${syncCfg.lastSyncAt ? `Last synced: <strong>${e(new Date(syncCfg.lastSyncAt).toLocaleString())}</strong>` : 'Never synced yet.'}
              </div>
            </div>
            <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
              <button type="submit" class="btn-primary text-xs px-4">Save &amp; Test Connection</button>
              <button type="button" id="sync-now-btn" class="btn-secondary text-xs px-4 border-sky-300 text-sky-800">Sync Now</button>
              <button type="button" id="sync-push-btn" class="btn-secondary text-xs px-4">Push Local &rarr; Cloud</button>
              <button type="button" id="sync-pull-btn" class="btn-secondary text-xs px-4">Pull Cloud &rarr; Local</button>
              <button type="button" id="sync-disable-btn" class="btn-secondary text-xs px-3 text-rose-700 border-rose-200 hover:bg-rose-50 ml-auto">Clear Sync Config</button>
            </div>
          </form>
        </div>

        <!-- Database Backup & Restore -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 mb-6">
          <div class="flex items-center justify-between flex-wrap gap-2 mb-1">
            <h4 class="font-bold text-[#0b3c4d]">Offline Database Backup &amp; Restore</h4>
            <span class="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-[11px] font-bold">Admin Only</span>
          </div>
          <p class="text-xs text-slate-500 mb-4">
            Because this system stores data locally in IndexedDB (offline-first), download periodic JSON backups so you can safely transfer or restore data on another device.
          </p>
          <div class="flex flex-wrap gap-3 items-center">
            <button type="button" id="backup-export-btn" class="btn-primary text-xs px-5 py-2.5">
              Download Full JSON Backup
            </button>
            <label class="btn-secondary text-xs px-5 py-2.5 cursor-pointer">
              Restore Backup JSON
              <input id="backup-import-input" type="file" accept="application/json,.json" class="hidden">
            </label>
          </div>
        </div>

        <!-- Danger Zone: Clear All Data (Admin Only) -->
        <div class="bg-white rounded-2xl border-2 border-rose-200 shadow-sm overflow-hidden">
          <div class="px-5 py-3.5 bg-rose-50 border-b border-rose-200 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h4 class="font-extrabold text-rose-800">Danger Zone — Clear All Data</h4>
              <p class="text-xs text-rose-700/80">Permanently delete stored records from this device. Restricted strictly to Administrators.</p>
            </div>
            <span class="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold uppercase tracking-wide">Admin Only</span>
          </div>
          <div class="p-5 space-y-4">
            <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-center">
              <div class="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                <div class="text-lg font-extrabold text-slate-900">${counts.pos}</div>
                <div class="text-[10px] font-bold uppercase text-slate-500">POs</div>
              </div>
              <div class="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                <div class="text-lg font-extrabold text-slate-900">${counts.grns}</div>
                <div class="text-[10px] font-bold uppercase text-slate-500">GRNs</div>
              </div>
              <div class="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                <div class="text-lg font-extrabold text-slate-900">${counts.inspections}</div>
                <div class="text-[10px] font-bold uppercase text-slate-500">Inspections</div>
              </div>
              <div class="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                <div class="text-lg font-extrabold text-slate-900">${counts.issues}</div>
                <div class="text-[10px] font-bold uppercase text-slate-500">Issues</div>
              </div>
              <div class="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                <div class="text-lg font-extrabold text-slate-900">${counts.adjustments}</div>
                <div class="text-[10px] font-bold uppercase text-slate-500">Returns/Dmg</div>
              </div>
              <div class="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                <div class="text-lg font-extrabold text-slate-900">${counts.items}</div>
                <div class="text-[10px] font-bold uppercase text-slate-500">Items</div>
              </div>
              <div class="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                <div class="text-lg font-extrabold text-slate-900">${counts.suppliers}</div>
                <div class="text-[10px] font-bold uppercase text-slate-500">Suppliers</div>
              </div>
            </div>

            <label class="flex items-start gap-2.5 text-xs text-slate-700 bg-rose-50/50 border border-rose-100 rounded-xl p-3 cursor-pointer select-none">
              <input id="clear-include-master" type="checkbox" class="mt-0.5 accent-rose-600">
              <span>
                <strong>Also clear Master Data</strong> (Packing Material Items &amp; Suppliers).
                Categories will reset to the 10 default categories. <strong>User accounts &amp; Document Control Settings are always preserved.</strong>
              </span>
            </label>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p class="text-[11px] text-slate-500">
                Tip: Download a JSON backup above before clearing data. Currently <strong>${totalTx}</strong> transaction record(s) stored.
              </p>
              <button type="button" id="clear-all-data-btn" class="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow transition">
                Clear All Data...
              </button>
            </div>
          </div>
        </div>

        <div class="sce-watermark sce-watermark-settings" aria-hidden="true">System created by N.K.L. De Silva</div>
      `;

      container.querySelectorAll('[data-meta-form]').forEach((form) => {
        form.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          if (!window.Auth.requireAdmin()) return;
          const key = form.dataset.metaForm;
          const record = {
            key,
            label: window.DBHelper.DEFAULT_SETTINGS[key].label,
            documentRef: form.elements.documentRef.value,
            issueNo: form.elements.issueNo.value,
            issuedDate: form.elements.issuedDate.value,
            revisionNo: form.elements.revisionNo.value,
            revisedDate: form.elements.revisedDate.value,
            approvedBy: form.elements.approvedBy.value
          };
          await window.db.settings.put(record);
          window.Utils.toast(`${record.label} settings saved.`, 'success');
        });
      });

      container.querySelectorAll('[data-meta-reset]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!window.Auth.requireAdmin()) return;
          const key = btn.dataset.metaReset;
          const def = window.DBHelper.DEFAULT_SETTINGS[key];
          if (!def) return;
          const ok = await window.Utils.confirm('Reset Document Control', `Reset "${def.label}" metadata to default values?`, 'Reset', false);
          if (!ok) return;
          await window.db.settings.put({ ...def });
          window.Utils.toast('Defaults restored.', 'info');
          this.render(container);
        });
      });

      // Cloud Sync handlers (Admin only)
      document.getElementById('sync-use-origin-btn')?.addEventListener('click', () => {
        if (/^https?:/i.test(window.location.origin)) {
          document.getElementById('sync-api-url').value = window.location.origin;
          window.Utils.toast(`Filled current site URL: ${window.location.origin}`, 'info', 2500);
        } else {
          window.Utils.toast('Open the deployed Vercel URL (https://...) first to auto-fill.', 'warning');
        }
      });

      document.getElementById('sync-config-form')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (!window.Auth.requireAdmin() || !window.CloudSync) return;
        const apiUrl = document.getElementById('sync-api-url').value.trim().replace(/\/+$/, '');
        const apiKey = document.getElementById('sync-api-key').value.trim();
        const autoSync = document.getElementById('sync-auto-toggle').checked;
        if (!apiUrl) {
          window.Utils.toast('Enter your Sync API URL (https://...).', 'warning');
          return;
        }
        if (/^mongodb/i.test(apiUrl)) {
          window.Utils.toast('Do not paste a mongodb+srv:// URL here. Use your deployed server HTTPS URL (see DEPLOY_GUIDE.md).', 'error', 5500);
          return;
        }
        const prev = window.CloudSync.loadConfig();
        window.CloudSync.saveConfig({ apiUrl, apiKey, autoSync, lastSyncAt: prev.lastSyncAt });
        try {
          const info = await window.CloudSync.testConnection(apiUrl, apiKey);
          window.Utils.toast(`Connected to MongoDB Atlas (${info.database || 'OK'})!`, 'success', 4000);
          this.render(container);
        } catch (err) {
          window.Utils.toast(`Settings saved, but connection failed: ${err.message}`, 'error', 5500);
        }
      });

      document.getElementById('sync-now-btn')?.addEventListener('click', async () => {
        if (!window.Auth.requireAdmin() || !window.CloudSync) return;
        await window.CloudSync.syncNow({ silent: false });
        this.render(container);
      });

      document.getElementById('sync-push-btn')?.addEventListener('click', async () => {
        if (!window.Auth.requireAdmin() || !window.CloudSync) return;
        const ok = await window.Utils.confirm(
          'Push Local Data to Cloud',
          'Upload this device\'s entire local database to MongoDB Atlas (replaces existing cloud snapshot)?',
          'Push Now',
          false
        );
        if (!ok) return;
        await window.CloudSync.pushAll({ silent: false });
        this.render(container);
      });

      document.getElementById('sync-pull-btn')?.addEventListener('click', async () => {
        if (!window.Auth.requireAdmin() || !window.CloudSync) return;
        const ok = await window.Utils.confirm(
          'Pull Cloud Data to This Device',
          'Download the MongoDB Atlas snapshot and replace this device\'s local database?',
          'Pull Now',
          true
        );
        if (!ok) return;
        await window.CloudSync.pullAll({ silent: false, reloadView: false });
        this.render(container);
      });

      document.getElementById('sync-disable-btn')?.addEventListener('click', async () => {
        if (!window.Auth.requireAdmin() || !window.CloudSync) return;
        const ok = await window.Utils.confirm(
          'Clear Cloud Sync Config',
          'Remove the Cloud Sync API URL & key from this device? Your local data and MongoDB Atlas data will NOT be deleted.',
          'Clear Config',
          false
        );
        if (!ok) return;
        window.CloudSync.saveConfig({ apiUrl: '', apiKey: '', autoSync: false, lastSyncAt: '' });
        window.Utils.toast('Cloud sync disabled on this device (Offline Local DB mode).', 'info');
        this.render(container);
      });

      document.getElementById('backup-export-btn').addEventListener('click', async () => {
        if (!window.Auth.requireAdmin()) return;
        const json = await window.DBHelper.exportBackupJSON();
        window.Utils.downloadFile(`SouthernCoast_PackingDB_Backup_${window.Utils.todayISO()}.json`, json, 'application/json');
        window.Utils.toast('Backup JSON downloaded.', 'success');
      });

      document.getElementById('backup-import-input').addEventListener('change', async (ev) => {
        if (!window.Auth.requireAdmin()) {
          ev.target.value = '';
          return;
        }
        const file = ev.target.files && ev.target.files[0];
        if (!file) return;
        const ok = await window.Utils.confirm(
          'Restore Database Backup',
          'Restoring a backup will replace all current data on this device. Continue?',
          'Restore Now',
          true
        );
        if (!ok) {
          ev.target.value = '';
          return;
        }
        try {
          const text = await file.text();
          await window.DBHelper.importBackupJSON(text);
          window.Utils.toast('Backup restored successfully! Reloading...', 'success');
          setTimeout(() => window.location.reload(), 900);
        } catch (err) {
          window.Utils.toast(err.message || 'Failed to restore backup.', 'error', 4500);
        }
      });

      // Clear All Data modal with Admin password + typed confirmation
      document.getElementById('clear-all-data-btn').addEventListener('click', () => {
        if (!window.Auth.requireAdmin()) return;
        const includeMasterData = !!document.getElementById('clear-include-master')?.checked;
        const scopeLabel = includeMasterData
          ? 'ALL transactions (POs, GRNs, Inspections, Issues, Returns/Damaged) AND Master Data (Items, Suppliers; Categories reset to defaults)'
          : 'ALL transactions (POs, GRNs, Inspections, Issues, Returns/Damaged). Master Data will be kept';

        const root = document.getElementById('modal-root');
        root.innerHTML = `
          <div id="clear-data-bg" class="fixed inset-0 z-[120] bg-slate-900/70 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div class="bg-white rounded-2xl shadow-2xl border-2 border-rose-300 max-w-md w-full p-5">
              <div class="flex items-center justify-between mb-2">
                <h3 class="text-base font-extrabold text-rose-700">Confirm Clear All Data</h3>
                <button type="button" id="clear-data-close" class="text-slate-400 hover:text-slate-700 text-xl leading-none">&times;</button>
              </div>
              <p class="text-xs text-slate-600 leading-relaxed mb-4">
                This action <strong>cannot be undone</strong>. It will permanently delete:<br>
                <span class="font-semibold text-rose-800">${e(scopeLabel)}</span>
              </p>
              <form id="clear-data-form" class="space-y-3" autocomplete="off">
                <div>
                  <label class="sce-label" for="clear-confirm-word">Type <strong>DELETE</strong> to confirm *</label>
                  <input id="clear-confirm-word" type="text" required class="sce-input font-mono" placeholder="DELETE">
                </div>
                <div>
                  <label class="sce-label" for="clear-admin-pwd">Your Admin Password *</label>
                  <input id="clear-admin-pwd" type="password" required class="sce-input" placeholder="Enter your Admin password">
                </div>
                <div id="clear-data-err" class="hidden rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs px-3 py-2"></div>
                <div class="flex justify-end gap-2 pt-2">
                  <button type="button" id="clear-data-cancel" class="btn-secondary text-xs">Cancel</button>
                  <button type="submit" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow">Permanently Clear Data</button>
                </div>
              </form>
            </div>
          </div>
        `;
        const close = () => { root.innerHTML = ''; };
        document.getElementById('clear-data-close').addEventListener('click', close);
        document.getElementById('clear-data-cancel').addEventListener('click', close);
        document.getElementById('clear-data-bg').addEventListener('click', (ev) => {
          if (ev.target.id === 'clear-data-bg') close();
        });
        document.getElementById('clear-data-form').addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const errEl = document.getElementById('clear-data-err');
          errEl.classList.add('hidden');
          const word = document.getElementById('clear-confirm-word').value.trim();
          const pwd = document.getElementById('clear-admin-pwd').value;
          if (word !== 'DELETE') {
            errEl.textContent = 'Please type DELETE in uppercase to confirm.';
            errEl.classList.remove('hidden');
            return;
          }
          try {
            await window.Auth.verifyAdminPassword(pwd);
            await window.DBHelper.clearAllData({ includeMasterData });
            close();
            window.Utils.toast(
              includeMasterData ? 'All transactions and master data cleared.' : 'All transaction data cleared.',
              'success',
              4000
            );
            this.render(container);
          } catch (err) {
            errEl.textContent = err.message || 'Failed to clear data.';
            errEl.classList.remove('hidden');
          }
        });
      });
    }
  };
})();
