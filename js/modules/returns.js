/* Southern Coast Exports (Pvt) Ltd - Returns & Damaged Packing Items Module */
(function () {
  'use strict';

  window.Modules = window.Modules || {};

  window.Modules.returns = {
    title: 'Returns & Damaged Items',
    subtitle: 'Post-issue adjustments linked to Shipment, GRN, and Lot Number',

    async render(container) {
      const e = window.Utils.esc;
      const fnum = window.Utils.formatNum;
      const today = window.Utils.todayISO();
      const userName = window.Auth.getDisplayName();

      const [issues, issueItems, grns, adjustments] = await Promise.all([
        window.db.issues.orderBy('id').reverse().toArray(),
        window.db.issueItems.toArray(),
        window.db.grns.toArray(),
        window.db.adjustments.orderBy('id').reverse().toArray()
      ]);

      const issueMap = new Map(issues.map((i) => [i.id, i]));
      const grnMap = new Map(grns.map((g) => [g.id, g]));

      // Compute already adjusted per issueItemId (fallback match on issueId+grnItemId+lotNumber)
      const adjByLine = new Map();
      for (const adj of adjustments) {
        const key = adj.issueItemId || `${adj.issueId}|${adj.grnId}|${adj.lotNumber}|${adj.itemName}`;
        adjByLine.set(key, (adjByLine.get(key) || 0) + window.Utils.toNum(adj.qty));
      }

      const getAdjustableLines = (issueId) =>
        issueItems
          .filter((ii) => ii.issueId === issueId)
          .map((ii) => {
            const grn = grnMap.get(ii.grnId);
            const usedAdj =
              (adjByLine.get(ii.id) || 0) +
              (adjByLine.get(`${ii.issueId}|${ii.grnId}|${ii.lotNumber}|${ii.itemName}`) || 0);
            const maxQty = Math.max(0, +(window.Utils.toNum(ii.issuedQty) - usedAdj).toFixed(3));
            return { ...ii, grnNumber: grn ? grn.grnNumber : '—', supplierName: grn ? grn.supplierName : '—', maxQty };
          });

      container.innerHTML = `
        <!-- Adjustment Form -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm mb-6 overflow-hidden">
          <div class="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
            <h3 class="font-bold text-[#0b3c4d]">Record Return or Damaged Packing Material</h3>
            <p class="text-xs text-slate-500">
              <strong>Returned</strong> adds quantity back into available GRN/Lot stock.
              <strong>Damaged</strong> logs wastage separately so net shipment usage stays accurate.
            </p>
          </div>

          <form id="adj-form" class="p-5 space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label class="sce-label" for="adj-type">Adjustment Type *</label>
                <select id="adj-type" required class="sce-input font-bold">
                  <option value="Returned">Returned (Add back to stock)</option>
                  <option value="Damaged">Damaged (Log wastage separately)</option>
                </select>
              </div>
              <div>
                <label class="sce-label" for="adj-date">Date *</label>
                <input id="adj-date" type="date" required class="sce-input" value="${today}">
              </div>
              <div class="sm:col-span-2">
                <label class="sce-label" for="adj-issue">Original Shipment *</label>
                <select id="adj-issue" required class="sce-input">
                  <option value="">-- Select shipment --</option>
                  ${issues
                    .map(
                      (iss) =>
                        `<option value="${iss.id}">${e(iss.shipmentName)} — Inv: ${e(iss.invoiceNumber || '—')} (${e(window.Utils.formatDate(iss.issuedDate))})</option>`
                    )
                    .join('')}
                </select>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div class="sm:col-span-2">
                <label class="sce-label" for="adj-line">Issued Item / GRN / Lot *</label>
                <select id="adj-line" required class="sce-input" disabled>
                  <option value="">-- Select a shipment first --</option>
                </select>
              </div>
              <div>
                <label class="sce-label" for="adj-qty">Quantity *</label>
                <input id="adj-qty" type="number" step="any" min="0.001" required class="sce-input font-bold text-right no-spin" placeholder="0">
                <p id="adj-max-hint" class="text-[11px] text-slate-400 mt-0.5">Select an issued line to see limit.</p>
              </div>
              <div>
                <label class="sce-label" for="adj-by">Recorded By *</label>
                <input id="adj-by" type="text" required class="sce-input" value="${e(userName)}">
              </div>
            </div>

            <div>
              <label class="sce-label" for="adj-reason">Reason / Comment</label>
              <input id="adj-reason" type="text" class="sce-input" placeholder="e.g. Excess cartons returned unused, or torn during packing">
            </div>

            <div class="flex justify-end pt-2 border-t border-slate-100">
              <button type="submit" class="btn-primary px-6">Save Adjustment</button>
            </div>
          </form>
        </div>

        <!-- History Table -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h3 class="font-bold text-slate-900">Returns &amp; Damaged Log</h3>
            <input id="adj-search" type="search" class="sce-input sm:w-64 py-1.5 text-xs" placeholder="Search shipment, item, GRN, lot...">
          </div>
          <div class="table-scroll">
            <table class="w-full text-sm min-w-[760px]">
              <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th class="px-4 py-2.5 text-left">Date</th>
                  <th class="px-4 py-2.5 text-left">Type</th>
                  <th class="px-4 py-2.5 text-left">Shipment</th>
                  <th class="px-4 py-2.5 text-left">Item</th>
                  <th class="px-4 py-2.5 text-left">GRN / Lot</th>
                  <th class="px-4 py-2.5 text-right">Qty</th>
                  <th class="px-4 py-2.5 text-left">Reason</th>
                  <th class="px-4 py-2.5 text-left">Recorded By</th>
                </tr>
              </thead>
              <tbody id="adj-list-tbody" class="divide-y divide-slate-100"></tbody>
            </table>
          </div>
        </div>
      `;

      let currentLines = [];

      const renderHistory = (query = '') => {
        const q = window.Utils.norm(query);
        const filtered = q
          ? adjustments.filter((a) => {
              const iss = issueMap.get(a.issueId);
              const grn = grnMap.get(a.grnId);
              return (
                window.Utils.norm(a.type).includes(q) ||
                window.Utils.norm(a.itemName).includes(q) ||
                window.Utils.norm(a.lotNumber).includes(q) ||
                window.Utils.norm(a.reason).includes(q) ||
                window.Utils.norm(iss ? iss.shipmentName : '').includes(q) ||
                window.Utils.norm(grn ? grn.grnNumber : '').includes(q)
              );
            })
          : adjustments;

        const tbody = document.getElementById('adj-list-tbody');
        if (!tbody) return;
        if (filtered.length === 0) {
          tbody.innerHTML = `<tr><td colspan="8" class="px-4 py-8 text-center text-slate-400">No returns or damaged records yet.</td></tr>`;
          return;
        }
        tbody.innerHTML = filtered
          .map((a) => {
            const iss = issueMap.get(a.issueId);
            const grn = grnMap.get(a.grnId);
            const isRet = a.type === 'Returned';
            return `
            <tr class="hover:bg-slate-50">
              <td class="px-4 py-2.5 text-slate-600">${e(window.Utils.formatDate(a.date))}</td>
              <td class="px-4 py-2.5">
                <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  isRet ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'
                }">${e(a.type)}</span>
              </td>
              <td class="px-4 py-2.5 font-semibold text-[#0b3c4d]">${iss ? e(iss.shipmentName) : '—'}</td>
              <td class="px-4 py-2.5 font-medium">${e(a.itemName)}</td>
              <td class="px-4 py-2.5 text-xs"><strong>${grn ? e(grn.grnNumber) : '—'}</strong> / ${e(a.lotNumber)}</td>
              <td class="px-4 py-2.5 text-right font-extrabold ${isRet ? 'text-emerald-700' : 'text-rose-700'}">${fnum(a.qty)}</td>
              <td class="px-4 py-2.5 text-xs text-slate-600">${e(a.reason || '—')}</td>
              <td class="px-4 py-2.5 text-xs text-slate-600">${e(a.recordedBy || '—')}</td>
            </tr>`;
          })
          .join('');
      };

      const issueSel = document.getElementById('adj-issue');
      const lineSel = document.getElementById('adj-line');
      const maxHint = document.getElementById('adj-max-hint');

      issueSel.addEventListener('change', () => {
        const id = Number(issueSel.value);
        if (!id) {
          currentLines = [];
          lineSel.disabled = true;
          lineSel.innerHTML = `<option value="">-- Select a shipment first --</option>`;
          maxHint.textContent = 'Select an issued line to see limit.';
          return;
        }
        currentLines = getAdjustableLines(id);
        lineSel.disabled = false;
        lineSel.innerHTML =
          `<option value="">-- Select item / GRN / Lot --</option>` +
          currentLines
            .map(
              (ln) =>
                `<option value="${ln.id}" ${ln.maxQty <= 0 ? 'disabled' : ''}>${e(ln.itemName)} | GRN: ${e(ln.grnNumber)} | Lot: ${e(ln.lotNumber)} | Issued: ${fnum(ln.issuedQty)} (Adjustable: ${fnum(ln.maxQty)})</option>`
            )
            .join('');
        maxHint.textContent = 'Select an issued line to see limit.';
      });

      lineSel.addEventListener('change', () => {
        const ln = currentLines.find((x) => x.id === Number(lineSel.value));
        if (!ln) {
          maxHint.textContent = 'Select an issued line to see limit.';
          return;
        }
        maxHint.textContent = `Maximum adjustable qty: ${fnum(ln.maxQty)} (Issued: ${fnum(ln.issuedQty)})`;
        document.getElementById('adj-qty').max = ln.maxQty;
      });

      document.getElementById('adj-form').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const type = document.getElementById('adj-type').value;
        const date = document.getElementById('adj-date').value;
        const issueId = Number(issueSel.value);
        const issueItemId = Number(lineSel.value);
        const qty = window.Utils.toNum(document.getElementById('adj-qty').value);
        const reason = document.getElementById('adj-reason').value.trim();
        const recordedBy = document.getElementById('adj-by').value.trim() || window.Auth.getDisplayName();

        const ln = currentLines.find((x) => x.id === issueItemId);
        if (!issueId || !ln) {
          window.Utils.toast('Please select a shipment and issued item line.', 'warning');
          return;
        }
        if (qty <= 0 || qty > ln.maxQty) {
          window.Utils.toast(`Quantity must be between 0 and ${fnum(ln.maxQty)}.`, 'warning');
          return;
        }

        await window.db.transaction('rw', window.db.adjustments, window.db.grnItems, async () => {
          await window.db.adjustments.add({
            date,
            type,
            issueId,
            issueItemId: ln.id,
            grnId: ln.grnId,
            grnItemId: ln.grnItemId,
            lotNumber: ln.lotNumber,
            itemName: ln.itemName,
            qty,
            reason,
            recordedBy,
            createdAt: new Date().toISOString()
          });

          // Returned items add back to available stock; Damaged items are logged separately!
          if (type === 'Returned' && ln.grnItemId) {
            const gi = await window.db.grnItems.get(ln.grnItemId);
            if (gi) {
              const nextBal = +(window.Utils.toNum(gi.balanceQty) + qty).toFixed(3);
              await window.db.grnItems.update(gi.id, { balanceQty: nextBal });
            }
          }
        });

        window.Utils.toast(
          type === 'Returned'
            ? `Returned ${fnum(qty)} of "${ln.itemName}" added back to Lot ${ln.lotNumber}.`
            : `Damaged ${fnum(qty)} of "${ln.itemName}" recorded separately.`,
          'success'
        );
        await this.render(container);
      });

      document.getElementById('adj-search').addEventListener(
        'input',
        window.Utils.debounce((ev) => renderHistory(ev.target.value), 150)
      );

      renderHistory();
    }
  };
})();
