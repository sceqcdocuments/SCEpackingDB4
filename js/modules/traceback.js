/* Southern Coast Exports (Pvt) Ltd - End-to-End Traceback Module */
(function () {
  'use strict';

  window.Modules = window.Modules || {};

  window.Modules.traceback = {
    title: 'Traceback System',
    subtitle: 'Instant end-to-end audit by Shipment Name, Date, or Invoice Number',
    presetQuery: '',

    async render(container) {
      const e = window.Utils.esc;
      const fnum = window.Utils.formatNum;

      const [issues, issueItems, grns, inspections, adjustments] = await Promise.all([
        window.db.issues.orderBy('id').reverse().toArray(),
        window.db.issueItems.toArray(),
        window.db.grns.toArray(),
        window.db.inspections.toArray(),
        window.db.adjustments.toArray()
      ]);

      const grnMap = new Map(grns.map((g) => [g.id, g]));
      const inspByGrnItem = new Map();
      const inspByGrnAndName = new Map();
      for (const ins of inspections) {
        if (ins.grnItemId) inspByGrnItem.set(ins.grnItemId, ins);
        inspByGrnAndName.set(`${ins.grnId}|${window.Utils.norm(ins.materialReceived)}`, ins);
      }

      const itemsByIssue = new Map();
      for (const ii of issueItems) {
        if (!itemsByIssue.has(ii.issueId)) itemsByIssue.set(ii.issueId, []);
        itemsByIssue.get(ii.issueId).push(ii);
      }

      const adjByIssue = new Map();
      for (const a of adjustments) {
        if (!adjByIssue.has(a.issueId)) adjByIssue.set(a.issueId, []);
        adjByIssue.get(a.issueId).push(a);
      }

      const initialQuery = this.presetQuery || '';
      this.presetQuery = '';

      container.innerHTML = `
        <!-- Search Panel -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 mb-6">
          <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div class="md:col-span-6">
              <label class="sce-label" for="tb-search">Search Shipment Name or Invoice Number</label>
              <input id="tb-search" type="search" class="sce-input py-2.5 text-sm font-medium" value="${e(initialQuery)}" placeholder="e.g. EU-TUNA-42 or EXP-2026-109">
            </div>
            <div class="md:col-span-3">
              <label class="sce-label" for="tb-date">Filter by Issued Date</label>
              <input id="tb-date" type="date" class="sce-input py-2.5 text-sm">
            </div>
            <div class="md:col-span-3 flex gap-2">
              <button type="button" id="tb-clear-btn" class="btn-secondary flex-1 py-2.5 text-xs">Clear</button>
              <button type="button" id="tb-export-btn" class="btn-primary flex-1 py-2.5 text-xs">Export CSV</button>
            </div>
          </div>
          <div id="tb-count" class="text-xs text-slate-500 mt-3"></div>
        </div>

        <!-- Results Container -->
        <div id="tb-results" class="space-y-4"></div>
      `;

      let lastFiltered = [];

      const findInspection = (ii) =>
        inspByGrnItem.get(ii.grnItemId) || inspByGrnAndName.get(`${ii.grnId}|${window.Utils.norm(ii.itemName)}`) || null;

      const calcLineAdjustments = (issueId, ii) => {
        const list = adjByIssue.get(issueId) || [];
        let returned = 0;
        let damaged = 0;
        for (const a of list) {
          const matchLine = a.issueItemId
            ? a.issueItemId === ii.id
            : a.grnId === ii.grnId && a.lotNumber === ii.lotNumber && a.itemName === ii.itemName;
          if (matchLine) {
            if (a.type === 'Returned') returned += window.Utils.toNum(a.qty);
            if (a.type === 'Damaged') damaged += window.Utils.toNum(a.qty);
          }
        }
        return { returned: +returned.toFixed(3), damaged: +damaged.toFixed(3) };
      };

      const renderResults = () => {
        const q = window.Utils.norm(document.getElementById('tb-search')?.value || '');
        const d = (document.getElementById('tb-date')?.value || '').trim();

        lastFiltered = issues.filter((iss) => {
          const matchDate = !d || iss.issuedDate === d;
          if (!matchDate) return false;
          if (!q) return true;
          return (
            window.Utils.norm(iss.shipmentName).includes(q) ||
            window.Utils.norm(iss.invoiceNumber).includes(q) ||
            window.Utils.norm(iss.issuedDate).includes(q) ||
            window.Utils.norm(iss.requestedBy).includes(q)
          );
        });

        const countEl = document.getElementById('tb-count');
        if (countEl) {
          countEl.textContent = `Showing ${lastFiltered.length} of ${issues.length} shipment issue record(s).`;
        }

        const resultsEl = document.getElementById('tb-results');
        if (!resultsEl) return;

        if (lastFiltered.length === 0) {
          resultsEl.innerHTML = `
            <div class="bg-white rounded-2xl border border-slate-200 p-10 text-center">
              <div class="text-slate-400 font-semibold">No matching shipment records found.</div>
              <p class="text-xs text-slate-400 mt-1">Try searching another Shipment Name, Invoice Number, or Issued Date.</p>
            </div>`;
          return;
        }

        resultsEl.innerHTML = lastFiltered
          .map((iss) => {
            const lines = itemsByIssue.get(iss.id) || [];
            const adjs = adjByIssue.get(iss.id) || [];

            const rowHtml = lines
              .map((ii) => {
                const grn = grnMap.get(ii.grnId);
                const ins = findInspection(ii);
                const { returned, damaged } = calcLineAdjustments(iss.id, ii);
                const net = Math.max(0, +(window.Utils.toNum(ii.issuedQty) - returned - damaged).toFixed(3));
                return `
                <tr class="hover:bg-slate-50">
                  <td class="px-3 py-2.5 font-semibold text-slate-900">${e(ii.itemName)}</td>
                  <td class="px-3 py-2.5 text-xs text-slate-600">${e(ii.category || '—')}</td>
                  <td class="px-3 py-2.5 font-bold text-[#0b3c4d]">${grn ? e(grn.grnNumber) : '—'}</td>
                  <td class="px-3 py-2.5 font-medium">${e(ii.lotNumber || '—')}</td>
                  <td class="px-3 py-2.5 text-xs text-slate-700">${grn ? e(grn.supplierName) : '—'}</td>
                  <td class="px-3 py-2.5 text-right font-bold text-sky-800">${fnum(ii.issuedQty)}</td>
                  <td class="px-3 py-2.5 text-right font-semibold ${returned > 0 ? 'text-emerald-700' : 'text-slate-400'}">${fnum(returned)}</td>
                  <td class="px-3 py-2.5 text-right font-semibold ${damaged > 0 ? 'text-rose-700' : 'text-slate-400'}">${fnum(damaged)}</td>
                  <td class="px-3 py-2.5 text-right font-extrabold text-slate-900">${fnum(net)}</td>
                  <td class="px-3 py-2.5 text-center whitespace-nowrap">
                    ${
                      ins
                        ? `<button type="button" data-view-insp="${ins.id}" class="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold">View Inspection</button>`
                        : `<span class="text-[11px] text-slate-400">No record</span>`
                    }
                  </td>
                </tr>`;
              })
              .join('');

            const adjHtml = adjs.length
              ? `
              <div class="px-5 py-3 bg-slate-50/70 border-t border-slate-200">
                <div class="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">Post-Issue Return / Damage Notes</div>
                <div class="flex flex-wrap gap-2">
                  ${adjs
                    .map(
                      (a) => `
                    <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] border ${
                      a.type === 'Returned'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }">
                      <strong>${e(a.type)}:</strong> ${fnum(a.qty)} &times; ${e(a.itemName)} (Lot ${e(a.lotNumber)})
                      ${a.reason ? `— ${e(a.reason)}` : ''}
                      <span class="opacity-70">(${e(window.Utils.formatDate(a.date))})</span>
                    </span>`
                    )
                    .join('')}
                </div>
              </div>`
              : '';

            return `
            <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div class="px-5 py-3.5 bg-gradient-to-r from-[#0b3c4d] to-[#0e6f8c] text-white flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div class="flex items-center gap-2 flex-wrap">
                    <h4 class="font-extrabold text-base">${e(iss.shipmentName)}</h4>
                    <span class="px-2 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">Inv: ${e(iss.invoiceNumber || '—')}</span>
                  </div>
                  <div class="text-xs text-sky-100 mt-0.5">
                    Issued: ${e(window.Utils.formatDate(iss.issuedDate))} &bull; Requested by: ${e(iss.requestedBy || '—')} &bull; Issued by: ${e(iss.issuedBy || '—')}
                  </div>
                </div>
                <div class="flex flex-wrap gap-2">
                  <button type="button" data-print-traceback="${iss.id}" class="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition shadow-sm">
                    Print Traceback Summary
                  </button>
                  <button type="button" data-print-issue="${iss.id}" class="px-3.5 py-1.5 rounded-xl bg-white text-[#0b3c4d] text-xs font-bold hover:bg-sky-50 transition shadow-sm">
                    Print Issue Note
                  </button>
                </div>
              </div>

              <div class="table-scroll">
                <table class="w-full text-sm min-w-[860px]">
                  <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th class="px-3 py-2 text-left">Item</th>
                      <th class="px-3 py-2 text-left">Category</th>
                      <th class="px-3 py-2 text-left">GRN No.</th>
                      <th class="px-3 py-2 text-left">Lot No.</th>
                      <th class="px-3 py-2 text-left">Supplier</th>
                      <th class="px-3 py-2 text-right">Issued</th>
                      <th class="px-3 py-2 text-right">Returned</th>
                      <th class="px-3 py-2 text-right">Damaged</th>
                      <th class="px-3 py-2 text-right">Net Used</th>
                      <th class="px-3 py-2 text-center">Inspection Report</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    ${rowHtml || `<tr><td colspan="10" class="px-4 py-4 text-center text-slate-400">No items linked.</td></tr>`}
                  </tbody>
                </table>
              </div>
              ${adjHtml}
            </div>`;
          })
          .join('');

        resultsEl.querySelectorAll('[data-print-traceback]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const iss = issues.find((x) => x.id === Number(btn.dataset.printTraceback));
            if (iss) {
              window.PrintEngine.printTracebackSummary(
                iss,
                itemsByIssue.get(iss.id) || [],
                grnMap,
                findInspection,
                adjByIssue.get(iss.id) || []
              );
            }
          });
        });

        resultsEl.querySelectorAll('[data-print-issue]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const iss = issues.find((x) => x.id === Number(btn.dataset.printIssue));
            if (iss) window.PrintEngine.printIssueNote(iss, itemsByIssue.get(iss.id) || []);
          });
        });

        resultsEl.querySelectorAll('[data-view-insp]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const ins = inspections.find((x) => x.id === Number(btn.dataset.viewInsp));
            if (ins) window.PrintEngine.printInspection(ins);
          });
        });
      };

      const exportCSV = () => {
        const csv = window.Utils.csvCell;
        const header = ['Issued Date', 'Shipment Name', 'Invoice Number', 'Item', 'Category', 'GRN Number', 'Lot Number', 'Supplier', 'Issued Qty', 'Returned Qty', 'Damaged Qty', 'Net Used', 'Requested By', 'Issued By'];
        const rows = [header.map(csv).join(',')];
        for (const iss of lastFiltered) {
          for (const ii of itemsByIssue.get(iss.id) || []) {
            const grn = grnMap.get(ii.grnId);
            const { returned, damaged } = calcLineAdjustments(iss.id, ii);
            const net = Math.max(0, +(window.Utils.toNum(ii.issuedQty) - returned - damaged).toFixed(3));
            rows.push(
              [
                iss.issuedDate,
                iss.shipmentName,
                iss.invoiceNumber,
                ii.itemName,
                ii.category || '',
                grn ? grn.grnNumber : '',
                ii.lotNumber || '',
                grn ? grn.supplierName : '',
                ii.issuedQty,
                returned,
                damaged,
                net,
                iss.requestedBy || '',
                iss.issuedBy || ''
              ]
                .map(csv)
                .join(',')
            );
          }
        }
        window.Utils.downloadFile(`SCE_Traceback_${window.Utils.todayISO()}.csv`, rows.join('\r\n'), 'text/csv;charset=utf-8');
        window.Utils.toast('Traceback report exported as CSV.', 'success');
      };

      document.getElementById('tb-search').addEventListener('input', window.Utils.debounce(renderResults, 120));
      document.getElementById('tb-date').addEventListener('change', renderResults);
      document.getElementById('tb-clear-btn').addEventListener('click', () => {
        document.getElementById('tb-search').value = '';
        document.getElementById('tb-date').value = '';
        renderResults();
      });
      document.getElementById('tb-export-btn').addEventListener('click', exportCSV);

      renderResults();
    }
  };
})();
