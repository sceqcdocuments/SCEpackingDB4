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

        <!-- Packing Material Movements -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mt-6">
          <div class="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 class="font-bold text-slate-900 text-sm">Packing Material Movements</h4>
              <p class="text-xs text-slate-500">Check receipts (GRN) and issues within a time period, filtered by item or packing category.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <select id="mov-period" class="sce-input text-xs py-1.5 w-32">
                <option value="7" selected>Last 7 Days</option>
                <option value="30">Last 30 Days</option>
                <option value="90">Last 90 Days</option>
                <option value="custom">Custom Range</option>
              </select>
              <input id="mov-from" type="date" class="sce-input text-xs py-1.5 w-36 hidden">
              <input id="mov-to" type="date" class="sce-input text-xs py-1.5 w-36 hidden">
              <select id="mov-category" class="sce-input text-xs py-1.5 w-40">
                <option value="">All Categories</option>
              </select>
              <select id="mov-item" class="sce-input text-xs py-1.5 w-44">
                <option value="">All Items</option>
              </select>
              <button type="button" id="mov-print-btn" class="px-3 py-1.5 rounded-lg bg-[#0b3c4d] hover:bg-[#092d3a] text-white text-xs font-bold whitespace-nowrap">Print Report</button>
            </div>
          </div>
          <div id="mov-summary" class="px-5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs text-slate-700 flex flex-wrap gap-4"></div>
          <div class="table-scroll">
            <table class="w-full text-sm min-w-[700px]">
              <thead class="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th class="px-4 py-2 text-left">Date</th>
                  <th class="px-4 py-2 text-left">Type</th>
                  <th class="px-4 py-2 text-left">Reference</th>
                  <th class="px-4 py-2 text-left">Item</th>
                  <th class="px-4 py-2 text-left">Category</th>
                  <th class="px-4 py-2 text-left">Lot No.</th>
                  <th class="px-4 py-2 text-right">Qty</th>
                </tr>
              </thead>
              <tbody id="mov-tbody" class="divide-y divide-slate-100"></tbody>
            </table>
          </div>
        </div>
      `;

      container.querySelectorAll('[data-go]').forEach((btn) => {
        btn.addEventListener('click', () => window.App.navigate(btn.dataset.go));
      });

      // Populate & wire Packing Material Movements
      const [allGrns, allGrnItems, allIssues, allIssueItems] = await Promise.all([
        window.db.grns.toArray(),
        window.db.grnItems.toArray(),
        window.db.issues.toArray(),
        window.db.issueItems.toArray()
      ]);
      const grnMap = new Map(allGrns.map((g) => [g.id, g]));
      const issueMap = new Map(allIssues.map((i) => [i.id, i]));

      const movements = [];
      for (const gi of allGrnItems) {
        const g = grnMap.get(gi.grnId);
        if (!g) continue;
        movements.push({
          date: g.receivingDate || (g.createdAt || '').slice(0, 10),
          type: 'IN',
          ref: g.grnNumber || 'GRN',
          itemName: gi.itemName || '',
          category: gi.category || '',
          lotNumber: gi.lotNumber || '—',
          qty: window.Utils.toNum(gi.receivedQty)
        });
      }
      for (const ii of allIssueItems) {
        const iss = issueMap.get(ii.issueId);
        if (!iss) continue;
        movements.push({
          date: iss.issuedDate || (iss.createdAt || '').slice(0, 10),
          type: 'OUT',
          ref: iss.shipmentName || 'Issue',
          itemName: ii.itemName || '',
          category: ii.category || '',
          lotNumber: ii.lotNumber || '—',
          qty: window.Utils.toNum(ii.issuedQty),
          additionalQty: window.Utils.toNum(ii.additionalQty || 0)
        });
      }
      movements.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

      const catSel = document.getElementById('mov-category');
      const itemSel = document.getElementById('mov-item');
      const periodSel = document.getElementById('mov-period');
      const fromInp = document.getElementById('mov-from');
      const toInp = document.getElementById('mov-to');

      const uniqueCats = [...new Set(movements.map((m) => m.category).filter(Boolean))].sort();
      const uniqueItems = [...new Set(movements.map((m) => m.itemName).filter(Boolean))].sort();
      uniqueCats.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        catSel.appendChild(opt);
      });
      uniqueItems.forEach((it) => {
        const opt = document.createElement('option');
        opt.value = it;
        opt.textContent = it;
        itemSel.appendChild(opt);
      });

      let lastFiltered = [];
      let lastTotals = { totalIn: 0, totalOut: 0, fromDate: '', toDate: '' };

      const renderMovements = () => {
        const period = periodSel.value;
        const today = new Date();
        let fromDate = '';
        let toDate = '';
        if (period === 'custom') {
          fromInp.classList.remove('hidden');
          toInp.classList.remove('hidden');
          fromDate = fromInp.value;
          toDate = toInp.value;
        } else {
          fromInp.classList.add('hidden');
          toInp.classList.add('hidden');
          const d = new Date(today);
          d.setDate(d.getDate() - Number(period));
          fromDate = d.toISOString().slice(0, 10);
          toDate = today.toISOString().slice(0, 10);
        }

        const cat = catSel.value;
        const item = itemSel.value;

        const filtered = movements.filter((m) => {
          if (fromDate && m.date < fromDate) return false;
          if (toDate && m.date > toDate) return false;
          if (cat && m.category !== cat) return false;
          if (item && m.itemName !== item) return false;
          return true;
        });

        let totalIn = 0;
        let totalOut = 0;
        filtered.forEach((m) => {
          if (m.type === 'IN') totalIn += m.qty;
          else totalOut += m.qty;
        });
        lastFiltered = filtered;
        lastTotals = { totalIn, totalOut, fromDate, toDate };

        document.getElementById('mov-summary').innerHTML = `
          <span><strong>Records:</strong> ${filtered.length}</span>
          <span class="text-emerald-700"><strong>Received (+):</strong> ${fnum(totalIn)}</span>
          <span class="text-sky-700"><strong>Issued (-):</strong> ${fnum(totalOut)}</span>
          <span><strong>Net:</strong> ${fnum(totalIn - totalOut)}</span>
        `;

        const tbody = document.getElementById('mov-tbody');
        if (filtered.length === 0) {
          tbody.innerHTML = `<tr><td colspan="7" class="px-4 py-6 text-center text-slate-400">No movements found for the selected period/filters.</td></tr>`;
          return;
        }
        tbody.innerHTML = filtered
          .map(
            (m) => `
          <tr class="hover:bg-slate-50">
            <td class="px-4 py-2 text-slate-600">${e(window.Utils.formatDate(m.date))}</td>
            <td class="px-4 py-2">
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${
                m.type === 'IN' ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-sky-700'
              }">${m.type === 'IN' ? 'GRN IN' : 'ISSUE OUT'}</span>
            </td>
            <td class="px-4 py-2 font-semibold text-[#0b3c4d]">${e(m.ref)}</td>
            <td class="px-4 py-2 font-medium text-slate-900">${e(m.itemName)}</td>
            <td class="px-4 py-2 text-xs text-slate-600">${e(m.category)}</td>
            <td class="px-4 py-2 text-xs font-semibold">${e(m.lotNumber)}</td>
            <td class="px-4 py-2 text-right font-bold ${m.type === 'IN' ? 'text-emerald-700' : 'text-sky-800'}">
              ${m.type === 'IN' ? '+' : '-'}${fnum(m.qty)}${m.additionalQty ? ` <span class="text-[10px] text-slate-500">(+${fnum(m.additionalQty)} addl)</span>` : ''}
            </td>
          </tr>`
          )
          .join('');
      };

      [periodSel, fromInp, toInp, catSel, itemSel].forEach((el) => el.addEventListener('change', renderMovements));
      document.getElementById('mov-print-btn')?.addEventListener('click', () => {
        const rowsHtml = lastFiltered
          .map(
            (m, i) => `
          <tr>
            <td style="text-align:center;">${i + 1}</td>
            <td>${e(window.Utils.formatDate(m.date))}</td>
            <td>${m.type === 'IN' ? 'GRN IN' : 'ISSUE OUT'}</td>
            <td style="font-weight:700;">${e(m.ref)}</td>
            <td>${e(m.itemName)}</td>
            <td>${e(m.category)}</td>
            <td>${e(m.lotNumber)}</td>
            <td style="text-align:right; font-weight:700;">${m.type === 'IN' ? '+' : '-'}${fnum(m.qty)}${m.additionalQty ? ` (+${fnum(m.additionalQty)} addl)` : ''}</td>
          </tr>`
          )
          .join('');
        const html = `
          <div style="border-bottom:2px solid #0b3c4d; padding-bottom:8px; margin-bottom:12px;">
            <div style="font-size:17px; font-weight:800; color:#0b3c4d;">Southern Coast Exports (Pvt) Ltd</div>
            <div style="font-size:13px; font-weight:700; color:#0e6f8c; margin-top:2px;">PACKING MATERIAL MOVEMENTS REPORT</div>
            <div style="font-size:11px; color:#334155; margin-top:4px;">
              Period: ${e(lastTotals.fromDate)} to ${e(lastTotals.toDate)}
              ${catSel.value ? ` &bull; Category: ${e(catSel.value)}` : ''}
              ${itemSel.value ? ` &bull; Item: ${e(itemSel.value)}` : ''}
            </div>
          </div>
          <div style="font-size:11.5px; margin-bottom:10px; display:flex; gap:18px;">
            <span><strong>Records:</strong> ${lastFiltered.length}</span>
            <span><strong>Received (+):</strong> ${fnum(lastTotals.totalIn)}</span>
            <span><strong>Issued (-):</strong> ${fnum(lastTotals.totalOut)}</span>
            <span><strong>Net:</strong> ${fnum(lastTotals.totalIn - lastTotals.totalOut)}</span>
          </div>
          <table class="a4-table">
            <thead>
              <tr>
                <th style="width:32px; text-align:center;">#</th>
                <th>Date</th>
                <th>Type</th>
                <th>Reference</th>
                <th>Item</th>
                <th>Category</th>
                <th>Lot No.</th>
                <th style="text-align:right;">Qty</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="8" style="text-align:center; padding:12px;">No movements found</td></tr>'}
            </tbody>
          </table>
        `;
        window.PrintEngine.openPrintModal('Packing Material Movements Report', html, 'landscape');
      });
      renderMovements();
    }
  };
})();
