/* Southern Coast Exports (Pvt) Ltd - GRN & Mandatory Item-Wise Inspection Module */
(function () {
  'use strict';

  window.Modules = window.Modules || {};

  let editingGrnId = null;
  let grnNumberTouched = false;
  let grnRows = []; // Each: { tempId, id?, itemName, category, lotNumber, receivedQty, prevIssuedQty, inspectionSaved, inspectionData }
  let cachedSuppliers = [];
  let cachedItems = [];
  let cachedCategories = [];
  let cachedPOs = [];
  let tempCounter = 1;

  function createRow(overrides = {}) {
    return {
      tempId: tempCounter++,
      id: overrides.id || null,
      itemName: overrides.itemName || '',
      category: overrides.category || '',
      lotNumber: overrides.lotNumber || '',
      receivedQty: overrides.receivedQty !== undefined ? overrides.receivedQty : '',
      prevIssuedQty: overrides.prevIssuedQty || 0,
      inspectionSaved: !!overrides.inspectionSaved,
      inspectionData: overrides.inspectionData || null
    };
  }

  async function loadLookups() {
    const [suppliers, items, categories, pos] = await Promise.all([
      window.db.suppliers.toArray(),
      window.db.items.toArray(),
      window.db.categories.toArray(),
      window.db.purchaseOrders.orderBy('id').reverse().toArray()
    ]);
    cachedSuppliers = suppliers.sort((a, b) => a.name.localeCompare(b.name));
    cachedCategories = categories.sort((a, b) => a.name.localeCompare(b.name));
    const catMap = new Map(cachedCategories.map((c) => [c.id, c.name]));
    cachedItems = items
      .map((i) => ({ ...i, categoryName: catMap.get(i.categoryId) || '' }))
      .sort((a, b) => a.name.localeCompare(b.name));
    cachedPOs = pos;
  }

  function areAllRowsInspected() {
    const activeRows = grnRows.filter((r) => r.itemName && r.itemName.trim() !== '');
    if (activeRows.length === 0) return false;
    return activeRows.every((r) => r.inspectionSaved === true && !!r.inspectionData);
  }

  function updateLockState() {
    const activeRows = grnRows.filter((r) => r.itemName && r.itemName.trim() !== '');
    const doneCount = activeRows.filter((r) => r.inspectionSaved && !!r.inspectionData).length;
    const allDone = activeRows.length > 0 && doneCount === activeRows.length;

    const saveBtn = document.getElementById('grn-save-btn');
    const printBtn = document.getElementById('grn-print-btn');
    const statusBox = document.getElementById('grn-lock-status');

    if (saveBtn) saveBtn.disabled = !allDone;
    if (printBtn) printBtn.disabled = !allDone;

    if (statusBox) {
      if (activeRows.length === 0) {
        statusBox.className = 'rounded-xl px-4 py-2.5 text-xs font-semibold bg-slate-100 border border-slate-200 text-slate-600 flex items-center gap-2';
        statusBox.innerHTML = '<span>🔒</span><span>Add at least one item and complete its Mandatory Packing Material Inspection to unlock Save &amp; Print.</span>';
      } else if (!allDone) {
        const pending = activeRows.length - doneCount;
        statusBox.className = 'rounded-xl px-4 py-2.5 text-xs font-semibold bg-amber-50 border border-amber-300 text-amber-800 flex items-center gap-2';
        statusBox.innerHTML = `<span>🔒</span><span><strong>Save &amp; Print LOCKED:</strong> ${doneCount}/${activeRows.length} item(s) inspected. Complete inspection for ${pending} remaining item(s).</span>`;
      } else {
        statusBox.className = 'rounded-xl px-4 py-2.5 text-xs font-semibold bg-emerald-50 border border-emerald-300 text-emerald-800 flex items-center gap-2';
        statusBox.innerHTML = `<span>✅</span><span><strong>Unlocked:</strong> All ${activeRows.length} item(s) have passed Mandatory Packing Material Inspection. Ready to Save &amp; Print GRN.</span>`;
      }
    }
  }

  /**
   * Mandatory Packing Material Inspection Pop-Up Modal (Item-Wise)
   */
  function openInspectionModal(rowIdx, onSaved) {
    const row = grnRows[rowIdx];
    if (!row) return;
    const itemName = (row.itemName || '').trim();
    const qty = window.Utils.toNum(row.receivedQty);
    if (!itemName) {
      window.Utils.toast('Please enter the Item Name before opening Inspection.', 'warning');
      return;
    }
    if (qty <= 0) {
      window.Utils.toast('Please enter a valid Receiving Quantity (> 0) before opening Inspection.', 'warning');
      return;
    }

    const grnDate = document.getElementById('grn-date')?.value || window.Utils.todayISO();
    const grnNumber = document.getElementById('grn-number')?.value.trim() || window.Utils.getJulianGrnPrefix(grnDate);
    const rules = window.InspectionRules;
    const e = window.Utils.esc;

    const existing = row.inspectionData;
    const timeVal = (existing && existing.time) || window.Utils.nowTime();
    const autoSample = rules.getDefaultSampleSize(row.category);
    const sampleSizeVal = existing && existing.sampleSize !== undefined ? existing.sampleSize : autoSample;
    let workingMatrix = existing && existing.matrix
      ? JSON.parse(JSON.stringify(existing.matrix))
      : rules.createEmptyMatrix();

    const checkedByVal = (existing && existing.checkedBy) || window.Auth.getDisplayName();

    const root = document.getElementById('modal-root');

    const buildTableBody = () =>
      rules.CRITERIA.map((crit) => {
        const rData = workingMatrix[crit.id] || { checks: {}, comment: '' };
        const checks = rData.checks || {};
        const colCells = rules.COLUMNS.map((col) => {
          if (!crit.active.includes(col)) {
            return `<td class="insp-cell-blank border border-slate-300 text-center text-[10px] font-semibold px-1 py-1.5">—</td>`;
          }
          const curVal = checks[col] || '';
          return `
            <td class="border border-slate-300 px-1.5 py-1.5 align-top bg-white">
              <div class="insp-check-group">
                ${['YES', 'NO', 'N/A']
                  .map(
                    (opt) => `
                  <label class="insp-check-label val-${opt === 'N/A' ? 'na' : opt.toLowerCase()} ${curVal === opt ? 'checked' : ''}">
                    <input type="checkbox" data-crit="${crit.id}" data-col="${col}" data-val="${opt}" ${curVal === opt ? 'checked' : ''}>
                    <span>${opt}</span>
                  </label>`
                  )
                  .join('')}
              </div>
            </td>`;
        }).join('');

        return `
          <tr>
            <td class="border border-slate-300 px-2 py-2 text-center font-bold text-slate-700 bg-slate-50">${crit.id}</td>
            <td class="border border-slate-300 px-2.5 py-2 font-semibold text-slate-800 text-xs min-w-[180px] bg-slate-50/50">${e(crit.name)}</td>
            ${colCells}
            <td class="border border-slate-300 px-1.5 py-1.5 align-top min-w-[140px]">
              <textarea data-comment="${crit.id}" rows="2" class="w-full text-xs border border-slate-200 rounded px-1.5 py-1 focus:outline-none focus:border-sky-600" placeholder="Comment...">${e(rData.comment || '')}</textarea>
            </td>
          </tr>`;
      }).join('');

    const c3HintCols = rules.getCriteria3CheckedColumns(row.category);
    const c3Hint = c3HintCols.length
      ? `Criteria #3 ("Physical measures") for "${row.category}": marks YES for ${c3HintCols.join(', ')}`
      : `Criteria #3: select applicable columns manually for "${row.category || 'Unspecified'}"`;

    root.innerHTML = `
      <div id="insp-modal-backdrop" class="fixed inset-0 z-[110] bg-slate-900/70 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-[1180px] max-h-[95vh] flex flex-col overflow-hidden">
          <!-- Modal Header -->
          <div class="px-4 sm:px-6 py-3.5 bg-gradient-to-r from-[#0b3c4d] to-[#0e6f8c] text-white flex items-center justify-between gap-3 flex-shrink-0">
            <div class="flex items-center gap-3 min-w-0">
              <img src="assets/logo.jpg" alt="Logo" class="w-9 h-9 rounded-lg bg-white p-0.5 object-contain flex-shrink-0">
              <div class="min-w-0">
                <h3 class="text-sm sm:text-base font-extrabold truncate">Packing Material Inspection Report</h3>
                <p class="text-[11px] text-sky-100 truncate">Mandatory item-wise inspection — ${e(itemName)}</p>
              </div>
            </div>
            <button type="button" id="insp-close-btn" class="p-1.5 rounded-lg hover:bg-white/20 text-white text-xl leading-none">&times;</button>
          </div>

          <!-- Modal Body -->
          <div class="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
            <!-- Auto-filled Header Fields -->
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div>
                <label class="sce-label">Date</label>
                <input id="insp-date" type="date" readonly class="sce-input py-1.5 text-xs" value="${e(grnDate)}">
              </div>
              <div>
                <label class="sce-label">GRN Number</label>
                <input id="insp-grn" type="text" readonly class="sce-input py-1.5 text-xs font-bold" value="${e(grnNumber)}">
              </div>
              <div>
                <label class="sce-label">Time</label>
                <input id="insp-time" type="time" class="sce-input py-1.5 text-xs" value="${e(timeVal)}">
              </div>
              <div class="col-span-2 sm:col-span-1">
                <label class="sce-label">Material Received</label>
                <input id="insp-material" type="text" readonly class="sce-input py-1.5 text-xs font-bold" value="${e(itemName)}">
              </div>
              <div>
                <label class="sce-label">Quantity Received</label>
                <input id="insp-qty" type="text" readonly class="sce-input py-1.5 text-xs font-bold" value="${e(window.Utils.formatNum(qty))}">
              </div>
              <div>
                <label class="sce-label" for="insp-sample-size">Sample Size</label>
                <input id="insp-sample-size" type="text" class="sce-input py-1.5 text-xs font-bold bg-white" value="${e(sampleSizeVal)}" placeholder="e.g. 1/50 or 1/10">
              </div>
            </div>

            <!-- Quick-Fill Bar -->
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-sky-50 border border-sky-200 rounded-xl px-4 py-2.5">
              <div class="text-xs text-sky-900">
                <strong>Category:</strong> ${e(row.category || 'Unspecified')}
                ${autoSample ? `&bull; Auto Sample Size: <strong>${e(autoSample)}</strong>` : ''}
                <div class="text-[11px] text-sky-700 mt-0.5">${e(c3Hint)}</div>
              </div>
              <div class="flex items-center gap-2 flex-shrink-0">
                <button type="button" id="insp-clear-btn" class="btn-secondary text-xs py-1.5 px-3">Clear All</button>
                <button type="button" id="insp-checked-btn" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow transition">
                  checked
                </button>
              </div>
            </div>

            <!-- 9 Criteria A-F Matrix -->
            <div class="table-scroll border border-slate-300 rounded-xl">
              <table class="w-full border-collapse min-w-[820px] text-xs">
                <thead class="bg-[#0b3c4d] text-white">
                  <tr>
                    <th class="border border-slate-500 px-2 py-2 text-center w-9">#</th>
                    <th class="border border-slate-500 px-2.5 py-2 text-left">Criteria</th>
                    <th class="border border-slate-500 px-2 py-2 text-center w-20">A</th>
                    <th class="border border-slate-500 px-2 py-2 text-center w-20">B</th>
                    <th class="border border-slate-500 px-2 py-2 text-center w-20">C</th>
                    <th class="border border-slate-500 px-2 py-2 text-center w-20">D</th>
                    <th class="border border-slate-500 px-2 py-2 text-center w-20">E</th>
                    <th class="border border-slate-500 px-2 py-2 text-center w-20">F</th>
                    <th class="border border-slate-500 px-2.5 py-2 text-left">Comment</th>
                  </tr>
                </thead>
                <tbody id="insp-matrix-tbody">${buildTableBody()}</tbody>
              </table>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label class="sce-label" for="insp-checked-by">Checked By</label>
                <input id="insp-checked-by" type="text" class="sce-input py-1.5 text-xs" value="${e(checkedByVal)}">
              </div>
              <div class="flex items-end">
                <div id="insp-summary-badge" class="text-xs font-semibold text-slate-600 px-3 py-2 rounded-lg bg-slate-100 w-full"></div>
              </div>
            </div>
          </div>

          <!-- Modal Footer -->
          <div class="px-4 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
            <button type="button" id="insp-preview-btn" class="btn-secondary text-xs">Print / View Report</button>
            <div class="flex items-center gap-2">
              <button type="button" id="insp-cancel-btn" class="btn-secondary text-xs">Cancel</button>
              <button type="button" id="insp-save-btn" class="btn-primary text-xs px-5">Save Inspection</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const refreshSummary = () => {
      const s = rules.summarizeMatrix(workingMatrix);
      const badge = document.getElementById('insp-summary-badge');
      if (badge) {
        badge.innerHTML = `Summary — YES: <strong class="text-emerald-700">${s.yes}</strong> &bull; NO: <strong class="text-rose-700">${s.no}</strong> &bull; N/A: <strong>${s.na}</strong> &bull; Status: <strong>${s.status}</strong>`;
      }
    };

    const tbody = document.getElementById('insp-matrix-tbody');
    const rerenderBody = () => {
      tbody.innerHTML = buildTableBody();
      refreshSummary();
    };

    tbody.addEventListener('change', (ev) => {
      const t = ev.target;
      if (t.matches('input[type="checkbox"][data-crit]')) {
        const critId = Number(t.dataset.crit);
        const col = t.dataset.col;
        const val = t.dataset.val;
        if (!workingMatrix[critId]) workingMatrix[critId] = { checks: {}, comment: '' };
        // Mutually exclusive toggle per cell (YES / NO / N/A)
        workingMatrix[critId].checks[col] = t.checked ? val : '';
        const td = t.closest('td');
        if (td) {
          td.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
            const isActive = cb.dataset.val === workingMatrix[critId].checks[col];
            cb.checked = isActive;
            cb.closest('label')?.classList.toggle('checked', isActive);
          });
        }
        refreshSummary();
      }
    });

    tbody.addEventListener('input', (ev) => {
      const t = ev.target;
      if (t.matches('textarea[data-comment]')) {
        const critId = Number(t.dataset.comment);
        if (!workingMatrix[critId]) workingMatrix[critId] = { checks: {}, comment: '' };
        workingMatrix[critId].comment = t.value;
      }
    });

    // Quick-fill "checked" button
    document.getElementById('insp-checked-btn').addEventListener('click', () => {
      workingMatrix = rules.applyCheckedQuickFill(workingMatrix, row.category);
      rerenderBody();
      window.Utils.toast('Quick-filled YES according to category compliance rules.', 'success', 2200);
    });

    document.getElementById('insp-clear-btn').addEventListener('click', () => {
      workingMatrix = rules.createEmptyMatrix();
      rerenderBody();
    });

    const buildInspectionPayload = () => ({
      date: document.getElementById('insp-date').value,
      grnNumber: document.getElementById('insp-grn').value.trim(),
      time: document.getElementById('insp-time').value,
      materialReceived: itemName,
      category: row.category || '',
      quantityReceived: qty,
      sampleSize: document.getElementById('insp-sample-size').value.trim(),
      checkedBy: document.getElementById('insp-checked-by').value.trim() || window.Auth.getDisplayName(),
      matrix: JSON.parse(JSON.stringify(workingMatrix)),
      savedAt: new Date().toISOString()
    });

    document.getElementById('insp-preview-btn').addEventListener('click', () => {
      window.PrintEngine.printInspection(buildInspectionPayload());
    });

    const closeModal = () => { root.innerHTML = ''; };
    document.getElementById('insp-close-btn').addEventListener('click', closeModal);
    document.getElementById('insp-cancel-btn').addEventListener('click', closeModal);
    document.getElementById('insp-modal-backdrop').addEventListener('click', (ev) => {
      if (ev.target.id === 'insp-modal-backdrop') closeModal();
    });

    document.getElementById('insp-save-btn').addEventListener('click', () => {
      const check = rules.validateMatrix(workingMatrix, row.category);
      if (!check.valid) {
        window.Utils.toast(check.message, 'warning', 4500);
        return;
      }
      const payload = buildInspectionPayload();
      row.inspectionData = payload;
      row.inspectionSaved = true;
      closeModal();
      window.Utils.toast(`Inspection saved for "${itemName}".`, 'success');
      if (typeof onSaved === 'function') onSaved();
    });

    refreshSummary();
  }

  window.Modules.grn = {
    title: 'Goods Received Note (GRN)',
    subtitle: 'Julian auto-numbered GRN with PO auto-fill and mandatory item-wise inspection lock',

    async render(container) {
      await loadLookups();
      if (grnRows.length === 0) grnRows = [createRow()];
      const e = window.Utils.esc;
      const today = window.Utils.todayISO();
      const autoGrnNo = editingGrnId ? '' : await window.Utils.generateUniqueGrnNumber(today);

      container.innerHTML = `
        <!-- GRN Form Card -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm mb-6 overflow-hidden">
          <div class="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 id="grn-form-heading" class="font-bold text-[#0b3c4d]">${editingGrnId ? 'Edit GRN' : 'Receive Goods (New GRN)'}</h3>
              <p class="text-xs text-slate-500">Enter/select a PO Number to auto-fill items. Receiving Qty remains editable.</p>
            </div>
            <button type="button" id="grn-reset-btn" class="btn-secondary text-xs py-1.5 px-3">New / Clear Form</button>
          </div>

          <div class="p-5 space-y-5">
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label class="sce-label" for="grn-date">Receiving Date *</label>
                <input id="grn-date" type="date" required class="sce-input" value="${today}">
              </div>
              <div>
                <label class="sce-label" for="grn-number">GRN Number (Julian) *</label>
                <input id="grn-number" type="text" required class="sce-input font-extrabold text-[#0b3c4d]" value="${e(autoGrnNo)}" placeholder="e.g. 26_363">
                <p class="text-[10px] text-slate-400 mt-0.5">Format: YY_JulianDate (e.g. 26_363)</p>
              </div>
              <div>
                <label class="sce-label" for="grn-po">PO Number (Auto-Fill)</label>
                <div class="flex gap-1.5">
                  <input id="grn-po" list="grn-po-list" type="text" class="sce-input font-semibold" placeholder="Select or enter PO">
                  <button type="button" id="grn-po-load-btn" class="btn-secondary px-2.5 text-xs flex-shrink-0" title="Auto-fill items from PO">Fill</button>
                </div>
                <datalist id="grn-po-list">
                  ${cachedPOs.map((p) => `<option value="${e(p.poNumber)}">${e(p.supplierName)}</option>`).join('')}
                </datalist>
              </div>
              <div>
                <div class="flex items-center justify-between mb-1">
                  <label class="sce-label !mb-0" for="grn-supplier">Supplier Name *</label>
                  <button type="button" id="grn-add-supplier-btn" class="text-[11px] font-bold text-sky-700 hover:underline">+ New Supplier</button>
                </div>
                <input id="grn-supplier" list="grn-suppliers-list" type="text" required class="sce-input" placeholder="Select or add supplier">
                <datalist id="grn-suppliers-list">
                  ${cachedSuppliers.map((s) => `<option value="${e(s.name)}"></option>`).join('')}
                </datalist>
              </div>
              <div>
                <label class="sce-label" for="grn-invoice">Invoice / Delivery Note No *</label>
                <input id="grn-invoice" type="text" class="sce-input" placeholder="e.g. INV-8841">
              </div>
            </div>

            <!-- GRN Items Table -->
            <div>
              <div class="flex items-center justify-between mb-2 flex-wrap gap-2">
                <h4 class="text-sm font-bold text-slate-800">Received Packing Materials (Item-Wise Inspection Required)</h4>
                <button type="button" id="grn-add-row-btn" class="btn-secondary text-xs py-1.5 px-3 border-sky-300 text-sky-800 bg-sky-50 hover:bg-sky-100">+ Add Item Row</button>
              </div>
              <div class="table-scroll border border-slate-200 rounded-xl">
                <table class="w-full text-sm min-w-[780px]">
                  <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th class="px-3 py-2 text-left w-8">#</th>
                      <th class="px-3 py-2 text-left">Item *</th>
                      <th class="px-3 py-2 text-left w-48">Category *</th>
                      <th class="px-3 py-2 text-left w-36">Lot Number *</th>
                      <th class="px-3 py-2 text-right w-28">Receiving Qty *</th>
                      <th class="px-3 py-2 text-center w-44">Packing Inspection</th>
                      <th class="px-2 py-2 text-center w-10"></th>
                    </tr>
                  </thead>
                  <tbody id="grn-rows-tbody" class="divide-y divide-slate-100"></tbody>
                </table>
              </div>
              <datalist id="grn-items-list">
                ${cachedItems.map((i) => `<option value="${e(i.name)}"></option>`).join('')}
              </datalist>
            </div>

            <!-- Lock Banner -->
            <div id="grn-lock-status"></div>

            <!-- Action Buttons -->
            <div class="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button type="button" id="grn-print-btn" disabled class="btn-secondary px-5">
                Print / View GRN (A4)
              </button>
              <button type="button" id="grn-save-btn" disabled class="btn-primary px-6">
                Save GRN
              </button>
            </div>
          </div>
        </div>

        <!-- Saved GRNs List -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h3 class="font-bold text-slate-900">Saved Goods Received Notes (GRNs)</h3>
            <input id="grn-search" type="search" class="sce-input sm:w-64 py-1.5 text-xs" placeholder="Search GRN, supplier, PO, invoice...">
          </div>
          <div class="table-scroll">
            <table class="w-full text-sm min-w-[760px]">
              <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th class="px-4 py-2.5 text-left">GRN Number</th>
                  <th class="px-4 py-2.5 text-left">Date</th>
                  <th class="px-4 py-2.5 text-left">Supplier</th>
                  <th class="px-4 py-2.5 text-left">PO Number</th>
                  <th class="px-4 py-2.5 text-left">Invoice / DN</th>
                  <th class="px-4 py-2.5 text-center">Items</th>
                  <th class="px-4 py-2.5 text-center">Inspection</th>
                  <th class="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody id="grn-list-tbody" class="divide-y divide-slate-100"></tbody>
            </table>
          </div>
        </div>
      `;

      const refreshDatalists = () => {
        const supDl = document.getElementById('grn-suppliers-list');
        if (supDl) supDl.innerHTML = cachedSuppliers.map((s) => `<option value="${e(s.name)}"></option>`).join('');
        const itemDl = document.getElementById('grn-items-list');
        if (itemDl) itemDl.innerHTML = cachedItems.map((i) => `<option value="${e(i.name)}"></option>`).join('');
      };

      const renderRows = () => {
        const tbody = document.getElementById('grn-rows-tbody');
        if (!tbody) return;
        tbody.innerHTML = grnRows
          .map(
            (r, idx) => `
          <tr data-idx="${idx}" class="${r.inspectionSaved ? 'bg-emerald-50/30' : ''}">
            <td class="px-3 py-2 font-semibold text-slate-500">${idx + 1}</td>
            <td class="px-2 py-2">
              <input type="text" list="grn-items-list" data-field="itemName" class="sce-input py-1.5 text-xs" value="${e(r.itemName)}" placeholder="Select or type item">
            </td>
            <td class="px-2 py-2">
              <select data-field="category" class="sce-input py-1.5 text-xs">
                <option value="">-- Category --</option>
                ${cachedCategories
                  .map(
                    (c) => `<option value="${e(c.name)}" ${c.name === r.category ? 'selected' : ''}>${e(c.name)}</option>`
                  )
                  .join('')}
              </select>
            </td>
            <td class="px-2 py-2">
              <input type="text" data-field="lotNumber" class="sce-input py-1.5 text-xs font-semibold" value="${e(r.lotNumber)}" placeholder="e.g. LOT-001">
            </td>
            <td class="px-2 py-2">
              <input type="number" step="any" min="0" data-field="receivedQty" class="sce-input py-1.5 text-xs text-right font-bold no-spin" value="${e(r.receivedQty)}" placeholder="0">
            </td>
            <td class="px-2 py-2 text-center">
              <button type="button" data-action="inspect" class="px-3 py-1.5 rounded-lg text-xs font-bold w-full transition shadow-sm ${
                r.inspectionSaved
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-amber-500 hover:bg-amber-600 text-white'
              }">
                ${r.inspectionSaved ? '✓ Inspected (Edit)' : 'Inspect (Required)'}
              </button>
            </td>
            <td class="px-2 py-2 text-center">
              <button type="button" data-action="remove" class="text-rose-500 hover:text-rose-700 font-bold text-lg leading-none" title="Remove row">&times;</button>
            </td>
          </tr>`
          )
          .join('');
        updateLockState();
      };

      const fillFromPO = async (poNumber) => {
        const clean = String(poNumber || '').trim();
        if (!clean) return;
        const po = await window.db.purchaseOrders.where('poNumber').equalsIgnoreCase(clean).first();
        if (!po) {
          window.Utils.toast(`PO "${clean}" not found.`, 'warning');
          return;
        }
        document.getElementById('grn-po').value = po.poNumber;
        document.getElementById('grn-supplier').value = po.supplierName || '';
        const grnNo = document.getElementById('grn-number').value.trim();
        grnRows = (po.items || []).map((it, idx) =>
          createRow({
            itemName: it.itemName,
            category: it.category || '',
            lotNumber: `${grnNo || 'LOT'}-${String(idx + 1).padStart(2, '0')}`,
            receivedQty: it.qty
          })
        );
        if (grnRows.length === 0) grnRows = [createRow()];
        renderRows();
        window.Utils.toast(`Auto-filled ${grnRows.length} item(s) from PO "${po.poNumber}". Receiving quantities remain editable.`, 'success');
      };

      const renderList = async (query = '') => {
        const [allGrns, allItems, allInsp] = await Promise.all([
          window.db.grns.orderBy('id').reverse().toArray(),
          window.db.grnItems.toArray(),
          window.db.inspections.toArray()
        ]);
        const itemsByGrn = new Map();
        for (const gi of allItems) {
          if (!itemsByGrn.has(gi.grnId)) itemsByGrn.set(gi.grnId, []);
          itemsByGrn.get(gi.grnId).push(gi);
        }
        const inspByGrn = new Map();
        for (const ins of allInsp) {
          if (!inspByGrn.has(ins.grnId)) inspByGrn.set(ins.grnId, []);
          inspByGrn.get(ins.grnId).push(ins);
        }

        const q = window.Utils.norm(query);
        const filtered = q
          ? allGrns.filter(
              (g) =>
                window.Utils.norm(g.grnNumber).includes(q) ||
                window.Utils.norm(g.supplierName).includes(q) ||
                window.Utils.norm(g.poNumber).includes(q) ||
                window.Utils.norm(g.invoiceNo).includes(q)
            )
          : allGrns;

        const tbody = document.getElementById('grn-list-tbody');
        if (!tbody) return;
        if (filtered.length === 0) {
          tbody.innerHTML = `<tr><td colspan="8" class="px-4 py-8 text-center text-slate-400">No GRNs recorded yet.</td></tr>`;
          return;
        }
        tbody.innerHTML = filtered
          .map((g) => {
            const gItems = itemsByGrn.get(g.id) || [];
            const gInsp = inspByGrn.get(g.id) || [];
            return `
            <tr class="hover:bg-slate-50">
              <td class="px-4 py-2.5">
                <div class="font-extrabold text-[#0b3c4d]">${e(g.grnNumber)}</div>
                <div class="text-[10px] text-slate-400 mt-0.5">
                  1st Entry: ${e(window.Utils.formatDate(g.createdAt || g.receivingDate))} (${e(g.receivedBy || '—')})
                </div>
              </td>
              <td class="px-4 py-2.5 text-slate-600">${e(window.Utils.formatDate(g.receivingDate))}</td>
              <td class="px-4 py-2.5 font-medium text-slate-800">${e(g.supplierName)}</td>
              <td class="px-4 py-2.5 text-slate-600">${e(g.poNumber || '—')}</td>
              <td class="px-4 py-2.5 text-slate-600">${e(g.invoiceNo || '—')}</td>
              <td class="px-4 py-2.5 text-center">${gItems.length}</td>
              <td class="px-4 py-2.5 text-center">
                <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  ✓ ${gInsp.length}/${gItems.length}
                </span>
              </td>
              <td class="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                ${window.Auth.isAdmin() ? `<button type="button" data-grn-edit="${g.id}" class="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold">Edit</button>` : ''}
                <button type="button" data-grn-print="${g.id}" class="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold">Print GRN</button>
                <button type="button" data-grn-insp="${g.id}" class="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold">Inspections</button>
                <button type="button" data-grn-del="${g.id}" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold">Del</button>
              </td>
            </tr>`;
          })
          .join('');

        tbody.querySelectorAll('[data-grn-edit]').forEach((b) => {
          b.addEventListener('click', async () => {
            if (!window.Auth.requireAdmin()) return;
            const id = Number(b.dataset.grnEdit);
            const grn = await window.db.grns.get(id);
            if (!grn) return;
            const gItems = await window.db.grnItems.where('grnId').equals(id).toArray();
            const gInsp = await window.db.inspections.where('grnId').equals(id).toArray();
            const inspByItemId = new Map(gInsp.map((ins) => [ins.grnItemId, ins]));

            editingGrnId = id;
            grnNumberTouched = true;
            document.getElementById('grn-form-heading').textContent = `Edit GRN: ${grn.grnNumber}`;
            document.getElementById('grn-number').value = grn.grnNumber || '';
            document.getElementById('grn-date').value = grn.receivingDate || window.Utils.todayISO();
            document.getElementById('grn-po').value = grn.poNumber || '';
            document.getElementById('grn-supplier').value = grn.supplierName || '';
            document.getElementById('grn-invoice').value = grn.invoiceNo || '';

            grnRows = gItems.map((it) =>
              createRow({
                existingItemId: it.id,
                itemName: it.itemName || '',
                category: it.category || '',
                lotNumber: it.lotNumber || '',
                receivedQty: it.receivedQty,
                inspectionSaved: true,
                inspectionData: inspByItemId.get(it.id) || {}
              })
            );
            if (grnRows.length === 0) grnRows = [createRow()];
            renderRows();
            window.scrollTo({ top: 0, behavior: 'smooth' });
            window.Utils.toast(`Loaded GRN "${grn.grnNumber}" for editing.`, 'info');
          });
        });

        tbody.querySelectorAll('[data-grn-print]').forEach((b) => {
          b.addEventListener('click', async () => {
            const id = Number(b.dataset.grnPrint);
            const grn = await window.db.grns.get(id);
            const gItems = await window.db.grnItems.where('grnId').equals(id).toArray();
            if (grn) window.PrintEngine.printGRN(grn, gItems);
          });
        });

        tbody.querySelectorAll('[data-grn-insp]').forEach((b) => {
          b.addEventListener('click', async () => {
            const id = Number(b.dataset.grnInsp);
            const grn = await window.db.grns.get(id);
            const list = await window.db.inspections.where('grnId').equals(id).toArray();
            if (!grn || list.length === 0) {
              window.Utils.toast('No inspection reports found for this GRN.', 'info');
              return;
            }
            if (list.length === 1) {
              window.PrintEngine.printInspection(list[0]);
              return;
            }
            // Picker modal for multiple item inspections
            const root = document.getElementById('modal-root');
            root.innerHTML = `
              <div id="insp-pick-bg" class="fixed inset-0 z-[110] bg-slate-900/60 flex items-center justify-center p-4">
                <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5">
                  <div class="flex items-center justify-between mb-3">
                    <h3 class="font-bold text-[#0b3c4d]">Inspection Reports — ${e(grn.grnNumber)}</h3>
                    <button type="button" id="insp-pick-close" class="text-slate-400 hover:text-slate-700 text-xl">&times;</button>
                  </div>
                  <div class="space-y-2">
                    ${list
                      .map(
                        (ins) => `
                      <button type="button" data-pick-insp="${ins.id}" class="w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-sky-50 hover:border-sky-300 transition">
                        <div class="font-bold text-sm text-slate-900">${e(ins.materialReceived)}</div>
                        <div class="text-xs text-slate-500">Qty: ${window.Utils.formatNum(ins.quantityReceived)} &bull; Sample: ${e(ins.sampleSize || '—')} &bull; Checked by: ${e(ins.checkedBy || '—')}</div>
                      </button>`
                      )
                      .join('')}
                  </div>
                </div>
              </div>
            `;
            document.getElementById('insp-pick-close').addEventListener('click', () => { root.innerHTML = ''; });
            document.getElementById('insp-pick-bg').addEventListener('click', (ev) => {
              if (ev.target.id === 'insp-pick-bg') root.innerHTML = '';
            });
            root.querySelectorAll('[data-pick-insp]').forEach((btn) => {
              btn.addEventListener('click', () => {
                const chosen = list.find((x) => x.id === Number(btn.dataset.pickInsp));
                root.innerHTML = '';
                if (chosen) window.PrintEngine.printInspection(chosen);
              });
            });
          });
        });

        tbody.querySelectorAll('[data-grn-del]').forEach((b) => {
          b.addEventListener('click', async () => {
            const id = Number(b.dataset.grnDel);
            const grn = await window.db.grns.get(id);
            if (!grn) return;
            const issuedRefs = await window.db.issueItems.where('grnId').equals(id).count();
            if (issuedRefs > 0) {
              window.Utils.toast('Cannot delete GRN because materials from this GRN have already been issued to shipments.', 'error', 4500);
              return;
            }
            const ok = await window.Utils.confirm('Delete GRN', `Delete GRN "${grn.grnNumber}" and its linked inspections?`, 'Delete', true);
            if (!ok) return;
          await window.db.transaction('rw', window.db.grns, window.db.grnItems, window.db.inspections, async () => {
              await window.db.inspections.where('grnId').equals(id).delete();
              await window.db.grnItems.where('grnId').equals(id).delete();
              await window.db.grns.delete(id);
            });
            window.Utils.toast(`GRN "${grn.grnNumber}" deleted.`, 'info');
            renderList(document.getElementById('grn-search')?.value || '');
          });
        });
      };

      // Form events
      const dateInput = document.getElementById('grn-date');
      const grnNoInput = document.getElementById('grn-number');
      grnNoInput.addEventListener('input', () => { grnNumberTouched = true; });
      dateInput.addEventListener('change', async () => {
        if (!editingGrnId && !grnNumberTouched) {
          grnNoInput.value = await window.Utils.generateUniqueGrnNumber(dateInput.value);
        }
      });

      document.getElementById('grn-po-load-btn').addEventListener('click', () => {
        fillFromPO(document.getElementById('grn-po').value);
      });
      document.getElementById('grn-po').addEventListener('change', () => {
        const val = document.getElementById('grn-po').value.trim();
        if (val && cachedPOs.some((p) => p.poNumber.toLowerCase() === val.toLowerCase())) {
          fillFromPO(val);
        }
      });

      document.getElementById('grn-add-supplier-btn').addEventListener('click', () => {
        window.Modules.po.openQuickAddSupplierModal((saved) => {
          refreshDatalists();
          document.getElementById('grn-supplier').value = saved.name;
        });
      });

      document.getElementById('grn-add-row-btn').addEventListener('click', () => {
        const grnNo = document.getElementById('grn-number').value.trim();
        grnRows.push(createRow({ lotNumber: `${grnNo || 'LOT'}-${String(grnRows.length + 1).padStart(2, '0')}` }));
        renderRows();
      });

      document.getElementById('grn-rows-tbody').addEventListener('input', (ev) => {
        const tr = ev.target.closest('tr[data-idx]');
        if (!tr) return;
        const idx = Number(tr.dataset.idx);
        const field = ev.target.dataset.field;
        if (!field || !grnRows[idx]) return;

        const prevVal = grnRows[idx][field];
        grnRows[idx][field] = ev.target.value;

        if (field === 'itemName') {
          const match = cachedItems.find((i) => i.name.toLowerCase() === ev.target.value.trim().toLowerCase());
          if (match && match.categoryName) {
            grnRows[idx].category = match.categoryName;
            const catSel = tr.querySelector('select[data-field="category"]');
            if (catSel) catSel.value = match.categoryName;
          }
          if (grnRows[idx].inspectionSaved && prevVal !== ev.target.value) {
            grnRows[idx].inspectionSaved = false;
            grnRows[idx].inspectionData = null;
            renderRows();
            return;
          }
        }
        if (field === 'receivedQty' && grnRows[idx].inspectionData) {
          grnRows[idx].inspectionData.quantityReceived = window.Utils.toNum(ev.target.value);
        }
        updateLockState();
      });

      document.getElementById('grn-rows-tbody').addEventListener('change', (ev) => {
        const tr = ev.target.closest('tr[data-idx]');
        if (!tr) return;
        const idx = Number(tr.dataset.idx);
        const field = ev.target.dataset.field;
        if (field === 'category' && grnRows[idx]) {
          grnRows[idx].category = ev.target.value;
          if (grnRows[idx].inspectionSaved) {
            grnRows[idx].inspectionSaved = false;
            grnRows[idx].inspectionData = null;
            renderRows();
          }
        }
      });

      document.getElementById('grn-rows-tbody').addEventListener('click', (ev) => {
        const tr = ev.target.closest('tr[data-idx]');
        if (!tr) return;
        const idx = Number(tr.dataset.idx);
        if (ev.target.closest('[data-action="inspect"]')) {
          openInspectionModal(idx, () => renderRows());
        } else if (ev.target.closest('[data-action="remove"]')) {
          if (grnRows.length <= 1) {
            grnRows = [createRow()];
          } else {
            grnRows.splice(idx, 1);
          }
          renderRows();
        }
      });

      const persistGrn = async (andPrint = false) => {
        if (!areAllRowsInspected()) {
          window.Utils.toast('Complete Mandatory Packing Material Inspection for every item before saving or printing GRN.', 'error', 4000);
          return;
        }
        const receivingDate = document.getElementById('grn-date').value;
        const grnNumber = document.getElementById('grn-number').value.trim();
        const poNumber = document.getElementById('grn-po').value.trim();
        const supplierName = document.getElementById('grn-supplier').value.trim();
        const invoiceNo = document.getElementById('grn-invoice').value.trim();

        if (!receivingDate || !grnNumber || !supplierName) {
          window.Utils.toast('Receiving Date, GRN Number, and Supplier Name are required.', 'warning');
          return;
        }

        const activeRows = grnRows.filter((r) => r.itemName && r.itemName.trim());
        for (const r of activeRows) {
          if (!r.lotNumber || !r.lotNumber.trim()) {
            window.Utils.toast(`Please enter a Lot Number for "${r.itemName}".`, 'warning');
            return;
          }
          if (window.Utils.toNum(r.receivedQty) <= 0) {
            window.Utils.toast(`Please enter a valid Receiving Quantity for "${r.itemName}".`, 'warning');
            return;
          }
        }

        const dup = await window.db.grns.where('grnNumber').equals(grnNumber).first();
        if (dup && dup.id !== editingGrnId) {
          window.Utils.toast(`GRN Number "${grnNumber}" already exists. Please use a unique number (e.g. ${grnNumber}-02).`, 'error', 4500);
          return;
        }

        // Auto-save new supplier & items to Master Data
        await window.DBHelper.upsertSupplier({ name: supplierName });
        for (const r of activeRows) {
          await window.DBHelper.upsertItem({ name: r.itemName.trim(), categoryName: r.category.trim() });
        }

        let savedGrn = null;
        let savedItems = [];

        try {
          await window.db.transaction(
          'rw',
          window.db.grns,
          window.db.grnItems,
          window.db.inspections,
          async () => {
            if (editingGrnId) {
              const existingGrn = await window.db.grns.get(editingGrnId);
              if (!existingGrn) throw new Error('GRN not found for editing.');
              savedGrn = {
                ...existingGrn,
                grnNumber,
                receivingDate,
                poNumber,
                supplierName,
                invoiceNo,
                inspectionComplete: true,
                updatedAt: new Date().toISOString(),
                updatedBy: window.Auth.getDisplayName()
              };
              await window.db.grns.update(editingGrnId, {
                grnNumber,
                receivingDate,
                poNumber,
                supplierName,
                invoiceNo,
                inspectionComplete: true,
                updatedAt: new Date().toISOString(),
                updatedBy: window.Auth.getDisplayName()
              });

              const oldItems = await window.db.grnItems.where('grnId').equals(editingGrnId).toArray();
              const oldById = new Map(oldItems.map((it) => [it.id, it]));
              const keptIds = new Set();

              for (const r of activeRows) {
                const qty = window.Utils.toNum(r.receivedQty);
                if (r.existingItemId && oldById.has(r.existingItemId)) {
                  const prev = oldById.get(r.existingItemId);
                  const delta = qty - window.Utils.toNum(prev.receivedQty);
                  const nextBal = Math.max(0, +(window.Utils.toNum(prev.balanceQty) + delta).toFixed(3));
                  const updatedItem = {
                    ...prev,
                    itemName: r.itemName.trim(),
                    category: r.category.trim(),
                    lotNumber: r.lotNumber.trim(),
                    receivedQty: qty,
                    balanceQty: nextBal,
                    inspectionSaved: true
                  };
                  await window.db.grnItems.update(prev.id, {
                    itemName: r.itemName.trim(),
                    category: r.category.trim(),
                    lotNumber: r.lotNumber.trim(),
                    receivedQty: qty,
                    balanceQty: nextBal,
                    inspectionSaved: true
                  });
                  keptIds.add(prev.id);
                  savedItems.push(updatedItem);

                  const grnInspections = await window.db.inspections.where('grnId').equals(editingGrnId).toArray();
                  const existingInsp = grnInspections.find((ins) => ins.grnItemId === prev.id);
                  if (existingInsp) {
                    const inspUpdate = {
                      ...r.inspectionData,
                      grnId: editingGrnId,
                      grnItemId: prev.id,
                      grnNumber,
                      date: receivingDate,
                      materialReceived: updatedItem.itemName,
                      category: updatedItem.category,
                      quantityReceived: qty
                    };
                    delete inspUpdate.id;
                    await window.db.inspections.update(existingInsp.id, inspUpdate);
                  }
                } else {
                  const itemRecord = {
                    grnId: editingGrnId,
                    itemName: r.itemName.trim(),
                    category: r.category.trim(),
                    lotNumber: r.lotNumber.trim(),
                    receivedQty: qty,
                    balanceQty: qty,
                    inspectionSaved: true
                  };
                  const grnItemId = await window.db.grnItems.add(itemRecord);
                  itemRecord.id = grnItemId;
                  savedItems.push(itemRecord);
                  const newInsp = {
                    ...r.inspectionData,
                    grnId: editingGrnId,
                    grnItemId,
                    grnNumber,
                    date: receivingDate,
                    materialReceived: itemRecord.itemName,
                    category: itemRecord.category,
                    quantityReceived: qty
                  };
                  delete newInsp.id;
                  await window.db.inspections.add(newInsp);
                }
              }

              for (const oldIt of oldItems) {
                if (!keptIds.has(oldIt.id)) {
                  await window.db.grnItems.delete(oldIt.id);
                  const oldInsps = await window.db.inspections.where('grnId').equals(editingGrnId).toArray();
                  for (const ins of oldInsps) {
                    if (ins.grnItemId === oldIt.id) await window.db.inspections.delete(ins.id);
                  }
                }
              }
            } else {
              savedGrn = {
                grnNumber,
                receivingDate,
                poNumber,
                supplierName,
                invoiceNo,
                inspectionComplete: true,
                receivedBy: window.Auth.getDisplayName(),
                createdAt: new Date().toISOString()
              };
              const grnId = await window.db.grns.add(savedGrn);
              savedGrn.id = grnId;

              for (const r of activeRows) {
                const qty = window.Utils.toNum(r.receivedQty);
                const itemRecord = {
                  grnId,
                  itemName: r.itemName.trim(),
                  category: r.category.trim(),
                  lotNumber: r.lotNumber.trim(),
                  receivedQty: qty,
                  balanceQty: qty,
                  inspectionSaved: true
                };
                const grnItemId = await window.db.grnItems.add(itemRecord);
                itemRecord.id = grnItemId;
                savedItems.push(itemRecord);

                await window.db.inspections.add({
                  ...r.inspectionData,
                  grnId,
                  grnItemId,
                  grnNumber,
                  date: receivingDate,
                  materialReceived: itemRecord.itemName,
                  category: itemRecord.category,
                  quantityReceived: qty
                });
              }
            }
          }
        );
        } catch (err) {
          console.error('[GRN Save Error]', err);
          window.Utils.toast((err && err.message) || String(err) || 'Failed to save GRN.', 'error', 5000);
          return;
        }

        window.Utils.toast(`GRN "${grnNumber}" and ${savedItems.length} inspection report(s) saved.`, 'success');
        if (andPrint) {
          window.PrintEngine.printGRN(savedGrn, savedItems);
        }

        // Reset form for next GRN
        editingGrnId = null;
        grnNumberTouched = false;
        grnRows = [createRow()];
        await loadLookups();
        refreshDatalists();
        document.getElementById('grn-date').value = window.Utils.todayISO();
        document.getElementById('grn-number').value = await window.Utils.generateUniqueGrnNumber(window.Utils.todayISO());
        document.getElementById('grn-po').value = '';
        document.getElementById('grn-supplier').value = '';
        document.getElementById('grn-invoice').value = '';
        renderRows();
        renderList(document.getElementById('grn-search')?.value || '');
      };

      document.getElementById('grn-save-btn').addEventListener('click', () => persistGrn(false));
      document.getElementById('grn-print-btn').addEventListener('click', () => persistGrn(true));
      document.getElementById('grn-reset-btn').addEventListener('click', async () => {
        editingGrnId = null;
        grnNumberTouched = false;
        grnRows = [createRow()];
        document.getElementById('grn-date').value = window.Utils.todayISO();
        document.getElementById('grn-number').value = await window.Utils.generateUniqueGrnNumber(window.Utils.todayISO());
        document.getElementById('grn-po').value = '';
        document.getElementById('grn-supplier').value = '';
        document.getElementById('grn-invoice').value = '';
        renderRows();
      });

      document.getElementById('grn-search').addEventListener(
        'input',
        window.Utils.debounce((ev) => renderList(ev.target.value), 150)
      );

      renderRows();
      await renderList();
    }
  };
})();
