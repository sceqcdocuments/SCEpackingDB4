/* Southern Coast Exports (Pvt) Ltd - Material Issuing to Shipment & FIFO Tracking */
(function () {
  'use strict';

  window.Modules = window.Modules || {};

  let issueCart = []; // { grnItemId, grnId, grnNumber, receivingDate, lotNumber, supplierName, itemName, category, availableQty, issuedQty, additionalQty }
  let editingIssueId = null;
  let availableBatches = [];

  async function refreshBatches() {
    availableBatches = await window.DBHelper.getFifoBatches({ onlyAvailable: true });
  }

  function getReservedQty(grnItemId) {
    return issueCart
      .filter((c) => c.grnItemId === grnItemId)
      .reduce((sum, c) => sum + window.Utils.toNum(c.issuedQty), 0);
  }

  function getItemOptions() {
    const map = new Map();
    for (const b of availableBatches) {
      const remaining = window.Utils.toNum(b.balanceQty) - getReservedQty(b.id);
      if (!map.has(b.itemName)) {
        map.set(b.itemName, { itemName: b.itemName, category: b.category || '', available: 0, lots: 0 });
      }
      const rec = map.get(b.itemName);
      rec.available += Math.max(0, remaining);
      if (remaining > 0) rec.lots += 1;
    }
    return Array.from(map.values()).sort((a, b) => a.itemName.localeCompare(b.itemName));
  }

  window.Modules.issue = {
    title: 'Issue to Shipment (FIFO)',
    subtitle: 'First-In, First-Out allocation from oldest available GRN & Lot Number',

    async render(container) {
      await refreshBatches();
      const e = window.Utils.esc;
      const fnum = window.Utils.formatNum;
      const today = window.Utils.todayISO();
      const userName = window.Auth.getDisplayName();

      container.innerHTML = `
        <!-- Issue Form Card -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm mb-6 overflow-hidden">
          <div class="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 class="font-bold text-[#0b3c4d]">Issue Packing Materials to Shipment</h3>
              <p class="text-xs text-slate-500">Automatically allocates stock from the oldest GRN / Receiving Date / Lot Number first (FIFO).</p>
            </div>
            <button type="button" id="iss-clear-btn" class="btn-secondary text-xs py-1.5 px-3">Clear Form</button>
          </div>

          <div class="p-5 space-y-5">
            <!-- Shipment Metadata -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label class="sce-label" for="iss-date">Issued Date *</label>
                <input id="iss-date" type="date" required class="sce-input" value="${today}">
              </div>
              <div class="lg:col-span-1">
                <label class="sce-label" for="iss-shipment">Shipment Name *</label>
                <input id="iss-shipment" type="text" required class="sce-input font-semibold" placeholder="e.g. EU-TUNA-42">
              </div>
              <div>
                <label class="sce-label" for="iss-invoice">Shipment Invoice No *</label>
                <input id="iss-invoice" type="text" required class="sce-input" placeholder="e.g. EXP-2026-109">
              </div>
              <div>
                <label class="sce-label" for="iss-requested-by">Requested By *</label>
                <input id="iss-requested-by" type="text" required class="sce-input" placeholder="Name / Department">
              </div>
              <div>
                <label class="sce-label" for="iss-issued-by">Material Issued By *</label>
                <input id="iss-issued-by" type="text" required class="sce-input" value="${e(userName)}">
              </div>
            </div>

            <!-- FIFO Auto-Allocator Bar -->
            <div class="bg-sky-50 border border-sky-200 rounded-2xl p-4">
              <div class="flex items-center justify-between flex-wrap gap-2 mb-3">
                <h4 class="text-sm font-bold text-[#0b3c4d]">Quick FIFO Auto-Allocate</h4>
                <span id="iss-selected-balance" class="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">Select an item to view balance</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div class="sm:col-span-6">
                  <label class="sce-label" for="iss-pick-item">Material Item</label>
                  <select id="iss-pick-item" class="sce-input bg-white"></select>
                </div>
                <div class="sm:col-span-3">
                  <label class="sce-label" for="iss-pick-qty">Qty to Issue</label>
                  <input id="iss-pick-qty" type="number" step="any" min="0" class="sce-input bg-white text-right font-bold no-spin" placeholder="0">
                </div>
                <div class="sm:col-span-3">
                  <button type="button" id="iss-allocate-btn" class="btn-primary w-full py-2.5">
                    Auto-Allocate FIFO
                  </button>
                </div>
              </div>
            </div>

            <!-- Allocated Issue Cart -->
            <div>
              <h4 class="text-sm font-bold text-slate-800 mb-2">Allocated Items for This Shipment</h4>
              <div class="table-scroll border border-slate-200 rounded-xl">
                <table class="w-full text-sm min-w-[700px]">
                  <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th class="px-3 py-2 text-left">Item</th>
                      <th class="px-3 py-2 text-left">Category</th>
                      <th class="px-3 py-2 text-left">GRN No.</th>
                      <th class="px-3 py-2 text-left">Lot No.</th>
                      <th class="px-3 py-2 text-left">Recv Date</th>
                      <th class="px-3 py-2 text-left">Supplier</th>
                      <th class="px-3 py-2 text-right">Issue Qty</th>
                      <th class="px-3 py-2 text-right">Additional Qty</th>
                      <th class="px-2 py-2 text-center w-10"></th>
                    </tr>
                  </thead>
                  <tbody id="iss-cart-tbody" class="divide-y divide-slate-100"></tbody>
                </table>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button type="button" id="iss-save-print-btn" class="btn-secondary border-sky-300 text-sky-800">
                Save &amp; Print Issue Note
              </button>
              <button type="button" id="iss-save-btn" class="btn-primary px-6">
                Save Material Issue
              </button>
            </div>
          </div>
        </div>

        <!-- Live Available Stock Balances (FIFO Queue) -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm mb-6 overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 class="font-bold text-slate-900">Available Stock Balances (FIFO Order)</h3>
              <p class="text-xs text-slate-500">Sorted oldest first. Click "+ Pick" to manually issue from a specific GRN/Lot.</p>
            </div>
            <input id="iss-stock-search" type="search" class="sce-input sm:w-64 py-1.5 text-xs" placeholder="Filter item, GRN, lot, supplier...">
          </div>
          <div class="table-scroll">
            <table class="w-full text-sm min-w-[760px]">
              <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th class="px-3 py-2.5 text-left w-20">FIFO</th>
                  <th class="px-3 py-2.5 text-left">Item</th>
                  <th class="px-3 py-2.5 text-left">Category</th>
                  <th class="px-3 py-2.5 text-left">GRN No.</th>
                  <th class="px-3 py-2.5 text-left">Lot No.</th>
                  <th class="px-3 py-2.5 text-left">Recv Date</th>
                  <th class="px-3 py-2.5 text-left">Supplier</th>
                  <th class="px-3 py-2.5 text-right">Available</th>
                  <th class="px-3 py-2.5 text-center w-20">Pick</th>
                </tr>
              </thead>
              <tbody id="iss-batches-tbody" class="divide-y divide-slate-100"></tbody>
            </table>
          </div>
        </div>

        <!-- Recent Shipment Issues -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200">
            <h3 class="font-bold text-slate-900">Recent Shipment Issue Notes</h3>
          </div>
          <div class="table-scroll">
            <table class="w-full text-sm min-w-[680px]">
              <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th class="px-4 py-2.5 text-left">Issued Date</th>
                  <th class="px-4 py-2.5 text-left">Shipment Name</th>
                  <th class="px-4 py-2.5 text-left">Invoice No</th>
                  <th class="px-4 py-2.5 text-left">Requested By</th>
                  <th class="px-4 py-2.5 text-left">Issued By</th>
                  <th class="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody id="iss-history-tbody" class="divide-y divide-slate-100"></tbody>
            </table>
          </div>
        </div>
      `;

      const renderItemSelect = () => {
        const sel = document.getElementById('iss-pick-item');
        if (!sel) return;
        const prev = sel.value;
        const options = getItemOptions();
        if (options.length === 0) {
          sel.innerHTML = `<option value="">No stock available</option>`;
          updateSelectedBalance();
          return;
        }
        sel.innerHTML =
          `<option value="">-- Choose material --</option>` +
          options
            .map(
              (o) =>
                `<option value="${e(o.itemName)}" ${o.itemName === prev ? 'selected' : ''}>${e(o.itemName)} (Avail: ${fnum(o.available)} across ${o.lots} lot${o.lots === 1 ? '' : 's'})</option>`
            )
            .join('');
        updateSelectedBalance();
      };

      const updateSelectedBalance = () => {
        const sel = document.getElementById('iss-pick-item');
        const badge = document.getElementById('iss-selected-balance');
        if (!sel || !badge) return;
        const name = sel.value;
        if (!name) {
          badge.textContent = 'Select an item to view balance';
          return;
        }
        const opt = getItemOptions().find((o) => o.itemName === name);
        badge.textContent = opt ? `Available Balance: ${fnum(opt.available)} (${opt.lots} FIFO lot${opt.lots === 1 ? '' : 's'})` : 'Balance: 0';
      };

      const renderCart = () => {
        const tbody = document.getElementById('iss-cart-tbody');
        if (!tbody) return;
        if (issueCart.length === 0) {
          tbody.innerHTML = `<tr><td colspan="9" class="px-4 py-6 text-center text-slate-400">No items allocated yet. Use Auto-Allocate FIFO above or pick a lot below.</td></tr>`;
          return;
        }
        tbody.innerHTML = issueCart
          .map(
            (c, idx) => `
          <tr data-idx="${idx}">
            <td class="px-3 py-2 font-semibold text-slate-900">${e(c.itemName)}</td>
            <td class="px-3 py-2 text-slate-600 text-xs">${e(c.category)}</td>
            <td class="px-3 py-2 font-bold text-[#0b3c4d]">${e(c.grnNumber)}</td>
            <td class="px-3 py-2 font-semibold">${e(c.lotNumber)}</td>
            <td class="px-3 py-2 text-xs text-slate-600">${e(window.Utils.formatDate(c.receivingDate))}</td>
            <td class="px-3 py-2 text-xs text-slate-700">${e(c.supplierName)}</td>
            <td class="px-3 py-2 text-right">
              <input type="number" min="0" step="0.001" data-cart-qty="${idx}" value="${window.Utils.toNum(c.issuedQty)}" class="w-24 text-right px-2 py-1 border border-slate-300 rounded-lg text-xs font-extrabold text-sky-800">
            </td>
            <td class="px-3 py-2 text-right">
              <input type="number" min="0" step="0.001" data-cart-addqty="${idx}" value="${window.Utils.toNum(c.additionalQty)}" class="w-24 text-right px-2 py-1 border border-slate-300 rounded-lg text-xs font-semibold">
            </td>
            <td class="px-2 py-2 text-center">
              <button type="button" data-cart-rem="${idx}" class="text-rose-500 hover:text-rose-700 font-bold text-lg leading-none">&times;</button>
            </td>
          </tr>`
          )
          .join('');
        tbody.querySelectorAll('[data-cart-qty]').forEach((inp) => {
          inp.addEventListener('input', () => {
            const idx = Number(inp.dataset.cartQty);
            if (issueCart[idx]) {
              issueCart[idx].issuedQty = Math.max(0, window.Utils.toNum(inp.value));
            }
          });
        });
        tbody.querySelectorAll('[data-cart-addqty]').forEach((inp) => {
          inp.addEventListener('input', () => {
            const idx = Number(inp.dataset.cartAddqty);
            if (issueCart[idx]) {
              issueCart[idx].additionalQty = Math.max(0, window.Utils.toNum(inp.value));
            }
          });
        });
      };

      const renderBatches = (query = '') => {
        const q = window.Utils.norm(query);
        const rankPerItem = new Map();
        const rows = availableBatches
          .map((b) => {
            const rank = (rankPerItem.get(b.itemName) || 0) + 1;
            rankPerItem.set(b.itemName, rank);
            const remaining = Math.max(0, window.Utils.toNum(b.balanceQty) - getReservedQty(b.id));
            return { ...b, fifoRank: rank, remaining };
          })
          .filter((b) => {
            if (!q) return true;
            return (
              window.Utils.norm(b.itemName).includes(q) ||
              window.Utils.norm(b.grnNumber).includes(q) ||
              window.Utils.norm(b.lotNumber).includes(q) ||
              window.Utils.norm(b.supplierName).includes(q) ||
              window.Utils.norm(b.category).includes(q)
            );
          });

        const tbody = document.getElementById('iss-batches-tbody');
        if (!tbody) return;
        if (rows.length === 0) {
          tbody.innerHTML = `<tr><td colspan="9" class="px-4 py-8 text-center text-slate-400">No available stock batches found.</td></tr>`;
          return;
        }
        tbody.innerHTML = rows
          .map(
            (b) => `
          <tr class="hover:bg-slate-50 ${b.fifoRank === 1 ? 'bg-emerald-50/30' : ''}">
            <td class="px-3 py-2">
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${
                b.fifoRank === 1 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
              }">#${b.fifoRank}${b.fifoRank === 1 ? ' Next' : ''}</span>
            </td>
            <td class="px-3 py-2 font-semibold text-slate-900">${e(b.itemName)}</td>
            <td class="px-3 py-2 text-xs text-slate-600">${e(b.category)}</td>
            <td class="px-3 py-2 font-bold text-[#0b3c4d]">${e(b.grnNumber)}</td>
            <td class="px-3 py-2 font-medium">${e(b.lotNumber)}</td>
            <td class="px-3 py-2 text-xs text-slate-600">${e(window.Utils.formatDate(b.receivingDate))}</td>
            <td class="px-3 py-2 text-xs text-slate-700">${e(b.supplierName)}</td>
            <td class="px-3 py-2 text-right font-extrabold ${b.remaining > 0 ? 'text-emerald-700' : 'text-slate-400'}">${fnum(b.remaining)}</td>
            <td class="px-3 py-2 text-center">
              <button type="button" data-pick-batch="${b.id}" ${b.remaining <= 0 ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 disabled:opacity-40 text-sky-800 text-xs font-bold">+ Pick</button>
            </td>
          </tr>`
          )
          .join('');

        tbody.querySelectorAll('[data-pick-batch]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const batchId = Number(btn.dataset.pickBatch);
            const b = availableBatches.find((x) => x.id === batchId);
            if (!b) return;
            const remaining = Math.max(0, window.Utils.toNum(b.balanceQty) - getReservedQty(b.id));
            if (remaining <= 0) return;

            const root = document.getElementById('modal-root');
            root.innerHTML = `
              <div id="pick-lot-bg" class="fixed inset-0 z-[110] bg-slate-900/60 flex items-center justify-center p-4">
                <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-5">
                  <h3 class="font-bold text-[#0b3c4d] mb-1">Issue from Lot</h3>
                  <p class="text-xs text-slate-500 mb-3">${e(b.itemName)} &bull; GRN ${e(b.grnNumber)} &bull; Lot ${e(b.lotNumber)}</p>
                  <label class="sce-label">Quantity (Max: ${fnum(remaining)})</label>
                  <input id="pick-lot-qty" type="number" step="any" min="0.001" max="${remaining}" value="${remaining}" class="sce-input font-bold text-right mb-4">
                  <div class="flex justify-end gap-2">
                    <button type="button" id="pick-lot-cancel" class="btn-secondary text-xs">Cancel</button>
                    <button type="button" id="pick-lot-add" class="btn-primary text-xs">Add to Issue</button>
                  </div>
                </div>
              </div>
            `;
            const close = () => { root.innerHTML = ''; };
            document.getElementById('pick-lot-cancel').addEventListener('click', close);
            document.getElementById('pick-lot-bg').addEventListener('click', (ev) => {
              if (ev.target.id === 'pick-lot-bg') close();
            });
            document.getElementById('pick-lot-add').addEventListener('click', () => {
              const qVal = window.Utils.toNum(document.getElementById('pick-lot-qty').value);
              if (qVal <= 0 || qVal > remaining) {
                window.Utils.toast(`Enter a quantity between 0 and ${remaining}.`, 'warning');
                return;
              }
              const existing = issueCart.find((c) => c.grnItemId === b.id);
              if (existing) {
                existing.issuedQty = +(existing.issuedQty + qVal).toFixed(3);
              } else {
                issueCart.push({
                  grnItemId: b.id,
                  grnId: b.grnId,
                  grnNumber: b.grnNumber,
                  receivingDate: b.receivingDate,
                  lotNumber: b.lotNumber,
                  supplierName: b.supplierName,
                  itemName: b.itemName,
                  category: b.category || '',
                  availableQty: b.balanceQty,
                  issuedQty: qVal
                });
              }
              close();
              renderCart();
              renderItemSelect();
              renderBatches(document.getElementById('iss-stock-search')?.value || '');
            });
          });
        });
      };

      const renderHistory = async () => {
        const list = await window.db.issues.orderBy('id').reverse().limit(15).toArray();
        const tbody = document.getElementById('iss-history-tbody');
        if (!tbody) return;
        if (list.length === 0) {
          tbody.innerHTML = `<tr><td colspan="6" class="px-4 py-6 text-center text-slate-400">No shipment issues recorded yet.</td></tr>`;
          return;
        }
        tbody.innerHTML = list
          .map(
            (iss) => `
          <tr class="hover:bg-slate-50">
            <td class="px-4 py-2.5 text-slate-600">${e(window.Utils.formatDate(iss.issuedDate))}</td>
            <td class="px-4 py-2.5">
              <div class="font-bold text-[#0b3c4d]">${e(iss.shipmentName)}</div>
              <div class="text-[10px] text-slate-400 mt-0.5">
                1st Entry: ${e(window.Utils.formatDate(iss.createdAt || iss.issuedDate))} (${e(iss.issuedBy || '—')})
              </div>
            </td>
            <td class="px-4 py-2.5 text-slate-700">${e(iss.invoiceNumber || '—')}</td>
            <td class="px-4 py-2.5 text-slate-600">${e(iss.requestedBy || '—')}</td>
            <td class="px-4 py-2.5 text-slate-600">${e(iss.issuedBy || '—')}</td>
            <td class="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
              ${window.Auth.isAdmin() ? `<button type="button" data-iss-edit="${iss.id}" class="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold">Edit</button>` : ''}
              <button type="button" data-iss-print="${iss.id}" class="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold">Print Note</button>
              <button type="button" data-iss-trace="${e(iss.shipmentName)}" class="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold">Traceback</button>
            </td>
          </tr>`
          )
          .join('');

        tbody.querySelectorAll('[data-iss-edit]').forEach((b) => {
          b.addEventListener('click', async () => {
            if (!window.Auth.requireAdmin()) return;
            const id = Number(b.dataset.issEdit);
            const iss = await window.db.issues.get(id);
            if (!iss) return;
            const items = await window.db.issueItems.where('issueId').equals(id).toArray();
            const grns = await window.db.grns.toArray();
            const grnMap = new Map(grns.map((g) => [g.id, g]));

            editingIssueId = id;
            document.getElementById('iss-date').value = iss.issuedDate || window.Utils.todayISO();
            document.getElementById('iss-shipment').value = iss.shipmentName || '';
            document.getElementById('iss-invoice').value = iss.invoiceNumber || '';
            document.getElementById('iss-requested-by').value = iss.requestedBy || '';

            issueCart = items.map((it) => {
              const g = grnMap.get(it.grnId) || {};
              return {
                grnItemId: it.grnItemId,
                grnId: it.grnId,
                grnNumber: g.grnNumber || '—',
                receivingDate: g.receivingDate || '',
                lotNumber: it.lotNumber || '',
                supplierName: g.supplierName || '—',
                itemName: it.itemName || '',
                category: it.category || '',
                issuedQty: window.Utils.toNum(it.issuedQty),
                additionalQty: window.Utils.toNum(it.additionalQty || 0)
              };
            });
            renderCart();
            window.scrollTo({ top: 0, behavior: 'smooth' });
            window.Utils.toast(`Loaded Issue Note "${iss.shipmentName}" for editing.`, 'info');
          });
        });

        tbody.querySelectorAll('[data-iss-print]').forEach((b) => {
          b.addEventListener('click', async () => {
            const iss = await window.db.issues.get(Number(b.dataset.issPrint));
            if (iss) window.PrintEngine.printIssueNote(iss);
          });
        });
        tbody.querySelectorAll('[data-iss-trace]').forEach((b) => {
          b.addEventListener('click', () => {
            window.Modules.traceback.presetQuery = b.dataset.issTrace;
            window.App.navigate('traceback');
          });
        });
      };

      // Events
      document.getElementById('iss-pick-item').addEventListener('change', updateSelectedBalance);

      document.getElementById('iss-allocate-btn').addEventListener('click', () => {
        const itemName = document.getElementById('iss-pick-item').value;
        let qtyNeeded = window.Utils.toNum(document.getElementById('iss-pick-qty').value);
        if (!itemName) {
          window.Utils.toast('Please select a material item.', 'warning');
          return;
        }
        if (qtyNeeded <= 0) {
          window.Utils.toast('Please enter a quantity greater than zero.', 'warning');
          return;
        }

        const batches = availableBatches.filter((b) => b.itemName === itemName);
        const totalAvail = batches.reduce(
          (sum, b) => sum + Math.max(0, window.Utils.toNum(b.balanceQty) - getReservedQty(b.id)),
          0
        );
        if (qtyNeeded > totalAvail) {
          window.Utils.toast(`Insufficient stock for "${itemName}". Available: ${fnum(totalAvail)}.`, 'error', 4000);
          return;
        }

        let allocatedLots = 0;
        for (const b of batches) {
          if (qtyNeeded <= 0) break;
          const remaining = Math.max(0, window.Utils.toNum(b.balanceQty) - getReservedQty(b.id));
          if (remaining <= 0) continue;
          const take = +Math.min(remaining, qtyNeeded).toFixed(3);
          const existing = issueCart.find((c) => c.grnItemId === b.id);
          if (existing) {
            existing.issuedQty = +(existing.issuedQty + take).toFixed(3);
          } else {
            issueCart.push({
              grnItemId: b.id,
              grnId: b.grnId,
              grnNumber: b.grnNumber,
              receivingDate: b.receivingDate,
              lotNumber: b.lotNumber,
              supplierName: b.supplierName,
              itemName: b.itemName,
              category: b.category || '',
              availableQty: b.balanceQty,
              issuedQty: take
            });
          }
          qtyNeeded = +(qtyNeeded - take).toFixed(3);
          allocatedLots++;
        }

        document.getElementById('iss-pick-qty').value = '';
        renderCart();
        renderItemSelect();
        renderBatches(document.getElementById('iss-stock-search')?.value || '');
        window.Utils.toast(`FIFO allocated "${itemName}" from ${allocatedLots} oldest lot(s).`, 'success');
      });

      document.getElementById('iss-cart-tbody').addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-cart-rem]');
        if (!btn) return;
        issueCart.splice(Number(btn.dataset.cartRem), 1);
        renderCart();
        renderItemSelect();
        renderBatches(document.getElementById('iss-stock-search')?.value || '');
      });

      document.getElementById('iss-stock-search').addEventListener(
        'input',
        window.Utils.debounce((ev) => renderBatches(ev.target.value), 150)
      );

      document.getElementById('iss-clear-btn').addEventListener('click', () => {
        editingIssueId = null;
        issueCart = [];
        document.getElementById('iss-shipment').value = '';
        document.getElementById('iss-invoice').value = '';
        document.getElementById('iss-requested-by').value = '';
        document.getElementById('iss-pick-qty').value = '';
        renderCart();
        renderItemSelect();
        renderBatches(document.getElementById('iss-stock-search')?.value || '');
      });

      const saveIssue = async (andPrint = false) => {
        const issuedDate = document.getElementById('iss-date').value;
        const shipmentName = document.getElementById('iss-shipment').value.trim();
        const invoiceNumber = document.getElementById('iss-invoice').value.trim();
        const requestedBy = document.getElementById('iss-requested-by').value.trim();
        const issuedBy = document.getElementById('iss-issued-by').value.trim() || window.Auth.getDisplayName();

        if (!issuedDate || !shipmentName || !invoiceNumber || !requestedBy) {
          window.Utils.toast('Issued Date, Shipment Name, Invoice Number, and Requested By are required.', 'warning');
          return;
        }
        if (issueCart.length === 0) {
          window.Utils.toast('Please allocate at least one material item to issue.', 'warning');
          return;
        }

        let savedIssue = null;
        let savedItems = [];

        try {
          await window.db.transaction(
            'rw',
            window.db.issues,
            window.db.issueItems,
            window.db.grnItems,
            async () => {
              if (editingIssueId) {
                const existingIssue = await window.db.issues.get(editingIssueId);
                if (!existingIssue) throw new Error('Issue Note not found for editing.');

                // Restore previous issued quantities before re-deducting
                const oldItems = await window.db.issueItems.where('issueId').equals(editingIssueId).toArray();
                for (const oldIt of oldItems) {
                  const fresh = await window.db.grnItems.get(oldIt.grnItemId);
                  if (fresh) {
                    const restored = +(window.Utils.toNum(fresh.balanceQty) + window.Utils.toNum(oldIt.issuedQty)).toFixed(3);
                    await window.db.grnItems.update(oldIt.grnItemId, { balanceQty: restored });
                  }
                }
                await window.db.issueItems.where('issueId').equals(editingIssueId).delete();

                // Verify live balances inside transaction
                for (const line of issueCart) {
                  const fresh = await window.db.grnItems.get(line.grnItemId);
                  if (!fresh || window.Utils.toNum(fresh.balanceQty) < window.Utils.toNum(line.issuedQty)) {
                    throw new Error(`Insufficient balance for ${line.itemName} (Lot ${line.lotNumber}).`);
                  }
                }

                savedIssue = {
                  ...existingIssue,
                  issuedDate,
                  shipmentName,
                  invoiceNumber,
                  requestedBy,
                  updatedAt: new Date().toISOString(),
                  updatedBy: window.Auth.getDisplayName()
                };
                await window.db.issues.put(savedIssue);

                for (const line of issueCart) {
                  const fresh = await window.db.grnItems.get(line.grnItemId);
                  const newBal = +(window.Utils.toNum(fresh.balanceQty) - window.Utils.toNum(line.issuedQty)).toFixed(3);
                  await window.db.grnItems.update(line.grnItemId, { balanceQty: Math.max(0, newBal) });

                  const iiRecord = {
                    issueId: editingIssueId,
                    grnId: line.grnId,
                    grnItemId: line.grnItemId,
                    lotNumber: line.lotNumber,
                    itemName: line.itemName,
                    category: line.category || '',
                    issuedQty: window.Utils.toNum(line.issuedQty),
                    additionalQty: window.Utils.toNum(line.additionalQty || 0)
                  };
                  iiRecord.id = await window.db.issueItems.add(iiRecord);
                  savedItems.push(iiRecord);
                }
              } else {
                // Verify live balances inside transaction
                for (const line of issueCart) {
                  const fresh = await window.db.grnItems.get(line.grnItemId);
                  if (!fresh || window.Utils.toNum(fresh.balanceQty) < window.Utils.toNum(line.issuedQty)) {
                    throw new Error(`Insufficient balance for ${line.itemName} (Lot ${line.lotNumber}).`);
                  }
                }

                savedIssue = {
                  issuedDate,
                  shipmentName,
                  invoiceNumber,
                  requestedBy,
                  issuedBy,
                  createdAt: new Date().toISOString()
                };
                const issueId = await window.db.issues.add(savedIssue);
                savedIssue.id = issueId;

                for (const line of issueCart) {
                  const fresh = await window.db.grnItems.get(line.grnItemId);
                  const newBal = +(window.Utils.toNum(fresh.balanceQty) - window.Utils.toNum(line.issuedQty)).toFixed(3);
                  await window.db.grnItems.update(line.grnItemId, { balanceQty: Math.max(0, newBal) });

                  const iiRecord = {
                    issueId,
                    grnId: line.grnId,
                    grnItemId: line.grnItemId,
                    lotNumber: line.lotNumber,
                    itemName: line.itemName,
                    category: line.category || '',
                    issuedQty: window.Utils.toNum(line.issuedQty),
                    additionalQty: window.Utils.toNum(line.additionalQty || 0)
                  };
                  iiRecord.id = await window.db.issueItems.add(iiRecord);
                  savedItems.push(iiRecord);
                }
              }
            }
          );
        } catch (err) {
          window.Utils.toast(err.message || 'Failed to save issue.', 'error', 4000);
          return;
        }

        window.Utils.toast(`Issued ${savedItems.length} lot(s) to shipment "${shipmentName}".`, 'success');
        if (andPrint) {
          window.PrintEngine.printIssueNote(savedIssue, savedItems);
        }

        editingIssueId = null;
        issueCart = [];
        document.getElementById('iss-shipment').value = '';
        document.getElementById('iss-invoice').value = '';
        document.getElementById('iss-requested-by').value = '';
        await refreshBatches();
        renderCart();
        renderItemSelect();
        renderBatches(document.getElementById('iss-stock-search')?.value || '');
        renderHistory();
      };

      document.getElementById('iss-save-btn').addEventListener('click', () => saveIssue(false));
      document.getElementById('iss-save-print-btn').addEventListener('click', () => saveIssue(true));

      renderItemSelect();
      renderCart();
      renderBatches();
      await renderHistory();
    }
  };
})();
