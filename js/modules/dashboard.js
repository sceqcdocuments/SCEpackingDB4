/* Southern Coast Exports (Pvt) Ltd - Dashboard Module */
(function () {
  'use strict';

  window.Modules = window.Modules || {};

  window.Modules.dashboard = {
    title: 'Dashboard',
    subtitle: 'Southern Coast Exports (Pvt) Ltd — Packing Materials Overview',

    async render(container) {
      const e = window.Utils.esc;
      const fnum = window.Utils.formatNum;

      const [poCount, grnCount, issueCount, adjCount, fifoBatches, recentGrns, recentIssues] =
        await Promise.all([
          window.db.purchaseOrders.count(),
          window.db.grns.count(),
          window.db.issues.count(),
          window.db.adjustments.count(),
          window.DBHelper.getFifoBatches({ onlyAvailable: true }),
          window.db.grns.orderBy('id').reverse().limit(5).toArray(),
          window.db.issues.orderBy('id').reverse().limit(5).toArray()
        ]);

      // Group available balance by item
      const stockMap = new Map();
      for (const b of fifoBatches) {
        const key = b.itemName;
        if (!stockMap.has(key)) {
          stockMap.set(key, {
            itemName: b.itemName,
            category: b.category || '—',
            totalBalance: 0,
            lotCount: 0,
            oldestDate: b.receivingDate,
            oldestGrn: b.grnNumber
          });
        }
        const entry = stockMap.get(key);
        entry.totalBalance += window.Utils.toNum(b.balanceQty);
        entry.lotCount += 1;
      }
      const stockSummary = Array.from(stockMap.values()).sort((a, b) => a.itemName.localeCompare(b.itemName));
      const totalAvailableUnits = fifoBatches.reduce((sum, b) => sum + window.Utils.toNum(b.balanceQty), 0);

      const user = window.Auth.getSession();
      const todayJulian = window.Utils.getJulianGrnPrefix(window.Utils.todayISO());

      container.innerHTML = `
        <!-- Welcome Banner -->
        <div class="rounded-2xl bg-gradient-to-r from-[#0b3c4d] via-[#0e6f8c] to-[#0b5570] text-white p-5 sm:p-6 shadow-md mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div class="flex items-center gap-4">
            <div class="w-14 h-14 rounded-2xl bg-white p-1.5 shadow flex-shrink-0 hidden sm:flex items-center justify-center">
              <img src="assets/logo.jpg" alt="Southern Coast Logo" class="w-full h-full object-contain rounded-lg">
            </div>
            <div>
              <p class="text-xs font-semibold uppercase tracking-widest text-sky-200">Welcome back, ${e(user ? user.fullName : '')}</p>
              <h3 class="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5">Packing Materials Store</h3>
              <p class="text-xs text-sky-100/90 mt-1">
                ${e(window.Utils.formatDate(window.Utils.todayISO()))} &bull; Today's Julian GRN Prefix: <strong class="text-white underline decoration-sky-300">${e(todayJulian)}</strong>
              </p>
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" data-go="grn" class="px-4 py-2.5 rounded-xl bg-white text-[#0b3c4d] font-bold text-xs sm:text-sm hover:bg-sky-50 transition shadow">+ New GRN</button>
            <button type="button" data-go="issue" class="px-4 py-2.5 rounded-xl bg-sky-500/30 border border-white/30 text-white font-bold text-xs sm:text-sm hover:bg-sky-500/40 transition">Issue to Shipment</button>
            <button type="button" data-go="traceback" class="px-4 py-2.5 rounded-xl bg-emerald-500 text-white font-bold text-xs sm:text-sm hover:bg-emerald-600 transition shadow">Traceback</button>
          </div>
        </div>

        <!-- KPI Cards -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 mb-6">
          <div class="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
            <div class="text-xs font-bold text-slate-500 uppercase tracking-wide">Purchase Orders</div>
            <div class="text-2xl sm:text-3xl font-extrabold text-[#0b3c4d] mt-1">${fnum(poCount)}</div>
            <button type="button" data-go="po" class="text-xs font-semibold text-sky-700 hover:underline mt-1">Manage POs →</button>
          </div>
          <div class="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
            <div class="text-xs font-bold text-slate-500 uppercase tracking-wide">GRNs Recorded</div>
            <div class="text-2xl sm:text-3xl font-extrabold text-emerald-700 mt-1">${fnum(grnCount)}</div>
            <button type="button" data-go="grn" class="text-xs font-semibold text-sky-700 hover:underline mt-1">Receive & Inspect →</button>
          </div>
          <div class="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
            <div class="text-xs font-bold text-slate-500 uppercase tracking-wide">Available Stock Qty</div>
            <div class="text-2xl sm:text-3xl font-extrabold text-sky-700 mt-1">${fnum(totalAvailableUnits)}</div>
            <div class="text-xs text-slate-500 mt-1">${fnum(fifoBatches.length)} active FIFO lot(s)</div>
          </div>
          <div class="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
            <div class="text-xs font-bold text-slate-500 uppercase tracking-wide">Shipment Issues</div>
            <div class="text-2xl sm:text-3xl font-extrabold text-amber-600 mt-1">${fnum(issueCount)}</div>
            <div class="text-xs text-slate-500 mt-1">${fnum(adjCount)} return/damage record(s)</div>
          </div>
        </div>

        <!-- Quick Action POS Tiles -->
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
          ${[
            { route: 'po', label: 'Purchase Orders', desc: 'Create & print PO', color: 'from-sky-50 to-white border-sky-200 text-sky-800' },
            { route: 'grn', label: 'GRN & Inspect', desc: 'Julian auto + lock', color: 'from-emerald-50 to-white border-emerald-200 text-emerald-800' },
            { route: 'issue', label: 'Issue Shipment', desc: 'FIFO allocation', color: 'from-indigo-50 to-white border-indigo-200 text-indigo-800' },
            { route: 'returns', label: 'Returns / Damage', desc: 'Post-issue adjusts', color: 'from-amber-50 to-white border-amber-200 text-amber-800' },
            { route: 'traceback', label: 'Traceback', desc: 'End-to-end audit', color: 'from-cyan-50 to-white border-cyan-200 text-cyan-800' },
            { route: 'masterdata', label: 'Master Data', desc: 'Items & suppliers', color: 'from-slate-100 to-white border-slate-200 text-slate-800' }
          ]
            .map(
              (t) => `
            <button type="button" data-go="${t.route}" class="text-left rounded-2xl p-3.5 bg-gradient-to-br ${t.color} border shadow-sm hover:shadow-md transition active:scale-[0.98]">
              <div class="font-bold text-sm leading-tight">${t.label}</div>
              <div class="text-[11px] opacity-75 mt-1">${t.desc}</div>
            </button>`
            )
            .join('')}
        </div>

        <!-- Live FIFO Stock Balances -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm mb-6 overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h4 class="font-bold text-slate-900">Live Stock Balances (FIFO Queue)</h4>
              <p class="text-xs text-slate-500">Oldest GRN &amp; Lot Number is prioritized first when issuing to shipments.</p>
            </div>
            <button type="button" data-go="issue" class="btn-secondary text-xs py-1.5 px-3">Issue Stock</button>
          </div>
          <div class="table-scroll">
            <table class="w-full text-sm">
              <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th class="px-4 py-2.5 text-left">Material Item</th>
                  <th class="px-4 py-2.5 text-left">Category</th>
                  <th class="px-4 py-2.5 text-left">Next FIFO GRN</th>
                  <th class="px-4 py-2.5 text-left">Oldest Date</th>
                  <th class="px-4 py-2.5 text-right">Active Lots</th>
                  <th class="px-4 py-2.5 text-right">Available Balance</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${
                  stockSummary.length
                    ? stockSummary
                        .map(
                          (s) => `
                  <tr class="hover:bg-slate-50">
                    <td class="px-4 py-2.5 font-semibold text-slate-900">${e(s.itemName)}</td>
                    <td class="px-4 py-2.5 text-slate-600">${e(s.category)}</td>
                    <td class="px-4 py-2.5"><span class="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-xs font-bold">${e(s.oldestGrn)}</span></td>
                    <td class="px-4 py-2.5 text-slate-600">${e(window.Utils.formatDate(s.oldestDate))}</td>
                    <td class="px-4 py-2.5 text-right text-slate-600">${s.lotCount}</td>
                    <td class="px-4 py-2.5 text-right font-extrabold text-emerald-700">${fnum(s.totalBalance)}</td>
                  </tr>`
                        )
                        .join('')
                    : `<tr><td colspan="6" class="px-4 py-8 text-center text-slate-400">No packing materials in stock yet. Record a Purchase Order and Goods Received Note (GRN) to get started.</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>

        <!-- Recent Activity -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div class="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
              <h4 class="font-bold text-slate-900 text-sm">Recent GRNs</h4>
              <button type="button" data-go="grn" class="text-xs font-semibold text-sky-700 hover:underline">View all</button>
            </div>
            <div class="divide-y divide-slate-100">
              ${
                recentGrns.length
                  ? recentGrns
                      .map(
                        (g) => `
                <div class="px-5 py-2.5 flex items-center justify-between gap-2 text-sm">
                  <div class="min-w-0">
                    <div class="font-bold text-slate-900 truncate">${e(g.grnNumber)} <span class="font-normal text-slate-500">— ${e(g.supplierName)}</span></div>
                    <div class="text-xs text-slate-500">${e(window.Utils.formatDate(g.receivingDate))} &bull; PO: ${e(g.poNumber || '—')}</div>
                  </div>
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${g.inspectionComplete ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}">
                    ${g.inspectionComplete ? 'Inspected' : 'Pending'}
                  </span>
                </div>`
                      )
                      .join('')
                  : `<div class="px-5 py-6 text-center text-xs text-slate-400">No GRNs recorded yet.</div>`
              }
            </div>
          </div>

          <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div class="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
              <h4 class="font-bold text-slate-900 text-sm">Recent Shipment Issues</h4>
              <button type="button" data-go="traceback" class="text-xs font-semibold text-sky-700 hover:underline">Traceback</button>
            </div>
            <div class="divide-y divide-slate-100">
              ${
                recentIssues.length
                  ? recentIssues
                      .map(
                        (iss) => `
                <div class="px-5 py-2.5 flex items-center justify-between gap-2 text-sm">
                  <div class="min-w-0">
                    <div class="font-bold text-slate-900 truncate">${e(iss.shipmentName)}</div>
                    <div class="text-xs text-slate-500">Inv: ${e(iss.invoiceNumber || '—')} &bull; ${e(window.Utils.formatDate(iss.issuedDate))}</div>
                  </div>
                  <span class="text-xs font-semibold text-sky-700 flex-shrink-0">Issued by ${e(iss.issuedBy || '—')}</span>
                </div>`
                      )
                      .join('')
                  : `<div class="px-5 py-6 text-center text-xs text-slate-400">No shipment issues recorded yet.</div>`
              }
            </div>
          </div>
        </div>
      `;

      container.querySelectorAll('[data-go]').forEach((btn) => {
        btn.addEventListener('click', () => window.App.navigate(btn.dataset.go));
      });
    }
  };
})();
