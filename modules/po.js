/* Southern Coast Exports (Pvt) Ltd - Purchase Order (PO) Module */
(function () {
  'use strict';

  window.Modules = window.Modules || {};

  let editingId = null;
  let lineItems = [];
  let cachedSuppliers = [];
  let cachedItems = [];
  let cachedCategories = [];

  function emptyLine() {
    return { itemName: '', category: '', qty: '', unitPrice: '', lineTotal: 0 };
  }

  async function loadMasterData() {
    const [suppliers, items, categories] = await Promise.all([
      window.db.suppliers.toArray(),
      window.db.items.toArray(),
      window.db.categories.toArray()
    ]);
    cachedSuppliers = suppliers.sort((a, b) => a.name.localeCompare(b.name));
    cachedCategories = categories.sort((a, b) => a.name.localeCompare(b.name));
    const catMap = new Map(cachedCategories.map((c) => [c.id, c.name]));
    cachedItems = items
      .map((i) => ({ ...i, categoryName: catMap.get(i.categoryId) || '' }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async function suggestPoNumber() {
    const year = new Date().getFullYear();
    const prefix = `PO-${year}-`;
    const all = await window.db.purchaseOrders.toArray();
    let max = 0;
    for (const po of all) {
      if (String(po.poNumber || '').startsWith(prefix)) {
        const num = parseInt(po.poNumber.slice(prefix.length), 10);
        if (Number.isFinite(num) && num > max) max = num;
      }
    }
    return `${prefix}${String(max + 1).padStart(3, '0')}`;
  }

  function openQuickAddSupplierModal(onAdded) {
    const root = document.getElementById('modal-root');
    const e = window.Utils.esc;
    root.innerHTML = `
      <div id="qa-sup-backdrop" class="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-base font-bold text-[#0b3c4d]">Add New Supplier</h3>
            <button type="button" id="qa-sup-close" class="text-slate-400 hover:text-slate-700 text-xl leading-none">&times;</button>
          </div>
          <form id="qa-sup-form" class="space-y-3">
            <div>
              <label class="sce-label">Supplier Name *</label>
              <input id="qa-sup-name" type="text" required class="sce-input" placeholder="e.g. Lanka Packaging (Pvt) Ltd">
            </div>
            <div>
              <label class="sce-label">Address</label>
              <textarea id="qa-sup-addr" rows="2" class="sce-input" placeholder="Supplier address"></textarea>
            </div>
            <div>
              <label class="sce-label">Contact Details</label>
              <input id="qa-sup-contact" type="text" class="sce-input" placeholder="Phone / Email">
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" id="qa-sup-cancel" class="btn-secondary">Cancel</button>
              <button type="submit" class="btn-primary">Save Supplier</button>
            </div>
          </form>
        </div>
      </div>
    `;
    const close = () => { root.innerHTML = ''; };
    document.getElementById('qa-sup-close').addEventListener('click', close);
    document.getElementById('qa-sup-cancel').addEventListener('click', close);
    document.getElementById('qa-sup-backdrop').addEventListener('click', (ev) => {
      if (ev.target.id === 'qa-sup-backdrop') close();
    });
    document.getElementById('qa-sup-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const name = document.getElementById('qa-sup-name').value.trim();
      const address = document.getElementById('qa-sup-addr').value.trim();
      const contact = document.getElementById('qa-sup-contact').value.trim();
      if (!name) return;
      const saved = await window.DBHelper.upsertSupplier({ name, address, contact });
      await loadMasterData();
      window.Utils.toast(`Supplier "${saved.name}" saved to Master Data.`, 'success');
      close();
      if (typeof onAdded === 'function') onAdded(saved);
    });
    setTimeout(() => document.getElementById('qa-sup-name')?.focus(), 50);
  }

  function openQuickAddItemModal(onAdded) {
    const root = document.getElementById('modal-root');
    const e = window.Utils.esc;
    root.innerHTML = `
      <div id="qa-item-backdrop" class="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-base font-bold text-[#0b3c4d]">Add New Packing Material Item</h3>
            <button type="button" id="qa-item-close" class="text-slate-400 hover:text-slate-700 text-xl leading-none">&times;</button>
          </div>
          <form id="qa-item-form" class="space-y-3">
            <div>
              <label class="sce-label">Item Name *</label>
              <input id="qa-item-name" type="text" required class="sce-input" placeholder="e.g. 5kg Export Carton">
            </div>
            <div>
              <label class="sce-label">Category *</label>
              <select id="qa-item-cat" required class="sce-input">
                <option value="">-- Select category --</option>
                ${cachedCategories.map((c) => `<option value="${e(c.name)}">${e(c.name)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="sce-label">Unit of Measure</label>
              <input id="qa-item-uom" type="text" class="sce-input" value="pcs" placeholder="pcs / kg / roll / sheet">
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" id="qa-item-cancel" class="btn-secondary">Cancel</button>
              <button type="submit" class="btn-primary">Save Item</button>
            </div>
          </form>
        </div>
      </div>
    `;
    const close = () => { root.innerHTML = ''; };
    document.getElementById('qa-item-close').addEventListener('click', close);
    document.getElementById('qa-item-cancel').addEventListener('click', close);
    document.getElementById('qa-item-backdrop').addEventListener('click', (ev) => {
      if (ev.target.id === 'qa-item-backdrop') close();
    });
    document.getElementById('qa-item-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const name = document.getElementById('qa-item-name').value.trim();
      const categoryName = document.getElementById('qa-item-cat').value.trim();
      const uom = document.getElementById('qa-item-uom').value.trim() || 'pcs';
      if (!name || !categoryName) return;
      const saved = await window.DBHelper.upsertItem({ name, categoryName, uom });
      await loadMasterData();
      window.Utils.toast(`Item "${saved.name}" saved to Master Data.`, 'success');
      close();
      if (typeof onAdded === 'function') onAdded({ ...saved, categoryName });
    });
    setTimeout(() => document.getElementById('qa-item-name')?.focus(), 50);
  }

  window.Modules.po = {
    title: 'Purchase Orders (PO)',
    subtitle: 'Create, save, and print A4 Purchase Orders (auto-saves new suppliers & items)',
    openQuickAddSupplierModal,
    openQuickAddItemModal,

    async render(container) {
      await loadMasterData();
      if (lineItems.length === 0) lineItems = [emptyLine()];
      const e = window.Utils.esc;
      const defaultPoNo = editingId ? '' : await suggestPoNumber();
      const sessionUser = window.Auth.getSession() || {};
      const userName = sessionUser.fullName || '';
      const userRecord = sessionUser.id ? await window.db.users.get(sessionUser.id) : null;
      const defaultMobile = (userRecord && userRecord.mobile) || sessionUser.mobile || '';
      const defaultTel = (userRecord && userRecord.telephone) || sessionUser.telephone || '';
      const defaultEmail = (userRecord && userRecord.email) || sessionUser.email || '';

      container.innerHTML = `
        <!-- PO Form Card -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm mb-6 overflow-hidden">
          <div class="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 class="font-bold text-[#0b3c4d]" id="po-form-heading">${editingId ? 'Edit Purchase Order' : 'Create New Purchase Order'}</h3>
              <p class="text-xs text-slate-500">New suppliers and items entered here are automatically saved to Master Data.</p>
            </div>
            <button type="button" id="po-reset-btn" class="btn-secondary text-xs py-1.5 px-3">New / Clear Form</button>
          </div>

          <form id="po-form" class="p-5 space-y-5">
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <div class="flex items-center justify-between mb-1">
                  <label class="sce-label !mb-0" for="po-supplier">Supplier Name *</label>
                  <button type="button" id="po-add-supplier-btn" class="text-[11px] font-bold text-sky-700 hover:underline">+ New Supplier</button>
                </div>
                <input id="po-supplier" list="po-suppliers-list" type="text" required class="sce-input" placeholder="Select or type new supplier">
                <datalist id="po-suppliers-list">
                  ${cachedSuppliers.map((s) => `<option value="${e(s.name)}"></option>`).join('')}
                </datalist>
              </div>
              <div>
                <label class="sce-label" for="po-address">Supplier Address</label>
                <input id="po-address" type="text" class="sce-input" placeholder="Auto-filled from Master Data">
              </div>
              <div>
                <label class="sce-label" for="po-number">PO Number *</label>
                <input id="po-number" type="text" required class="sce-input font-bold" value="${e(defaultPoNo)}" placeholder="e.g. PO-2026-001">
              </div>
              <div>
                <label class="sce-label" for="po-date">PO Date *</label>
                <input id="po-date" type="date" required class="sce-input" value="${window.Utils.todayISO()}">
              </div>
              <div>
                <label class="sce-label" for="po-delivery-date">Date of Delivery</label>
                <input id="po-delivery-date" type="date" class="sce-input">
              </div>
            </div>

            <!-- Line Items -->
            <div>
              <div class="flex items-center justify-between mb-2 flex-wrap gap-2">
                <h4 class="text-sm font-bold text-slate-800">Order Line Items</h4>
                <div class="flex gap-2">
                  <button type="button" id="po-quick-item-btn" class="btn-secondary text-xs py-1.5 px-3">+ New Master Item</button>
                  <button type="button" id="po-add-line-btn" class="btn-secondary text-xs py-1.5 px-3 border-sky-300 text-sky-800 bg-sky-50 hover:bg-sky-100">+ Add Row</button>
                </div>
              </div>
              <div class="table-scroll border border-slate-200 rounded-xl">
                <table class="w-full text-sm min-w-[680px]">
                  <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th class="px-3 py-2 text-left w-10">#</th>
                      <th class="px-3 py-2 text-left">Item Name *</th>
                      <th class="px-3 py-2 text-left w-52">Category *</th>
                      <th class="px-3 py-2 text-right w-28">Order Qty *</th>
                      <th class="px-3 py-2 text-right w-32">Unit Price</th>
                      <th class="px-3 py-2 text-right w-32">Line Total</th>
                      <th class="px-2 py-2 text-center w-12"></th>
                    </tr>
                  </thead>
                  <tbody id="po-lines-tbody" class="divide-y divide-slate-100"></tbody>
                  <tfoot class="bg-slate-50 border-t border-slate-200">
                    <tr>
                      <td colspan="5" class="px-3 py-2.5 text-right text-xs font-bold uppercase text-slate-600">Grand Total</td>
                      <td id="po-grand-total" class="px-3 py-2.5 text-right text-base font-extrabold text-[#0b3c4d]">0.00</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <datalist id="po-items-list">
                ${cachedItems.map((i) => `<option value="${e(i.name)}"></option>`).join('')}
              </datalist>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label class="sce-label" for="po-prepared-by">Prepared By (Auto-Filled)</label>
                <input id="po-prepared-by" type="text" readonly class="sce-input font-semibold" value="${e(userName)}">
              </div>
              <div class="md:col-span-2">
                <label class="sce-label" for="po-notes">Notes (Optional)</label>
                <input id="po-notes" type="text" class="sce-input" placeholder="Delivery instructions or remarks">
              </div>
            </div>

            <!-- Editable Contact Information (printed at bottom of A4 PO) -->
            <div class="rounded-xl bg-sky-50/70 border border-sky-200 p-4 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 class="text-xs font-extrabold uppercase tracking-wide text-[#0b3c4d]">Contact Information (Printed at Bottom of PO)</h4>
                  <p class="text-[11px] text-slate-600">Auto-filled from logged-in user (<strong>${e(sessionUser.username || '')}</strong> / ${e(sessionUser.role || '')}). You can edit these details below.</p>
                </div>
                <label class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-900 cursor-pointer select-none">
                  <input id="po-save-contact-profile" type="checkbox" checked class="accent-[#0e6f8c]">
                  Save updates to my profile
                </label>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label class="sce-label" for="po-contact-mobile">Mobile Number</label>
                  <input id="po-contact-mobile" type="tel" class="sce-input bg-white py-1.5 text-xs" value="${e(defaultMobile)}" placeholder="e.g. +94 77 123 4567">
                </div>
                <div>
                  <label class="sce-label" for="po-contact-tel">Telephone</label>
                  <input id="po-contact-tel" type="tel" class="sce-input bg-white py-1.5 text-xs" value="${e(defaultTel)}" placeholder="e.g. +94 31 222 3344">
                </div>
                <div>
                  <label class="sce-label" for="po-contact-email">Email</label>
                  <input id="po-contact-email" type="email" class="sce-input bg-white py-1.5 text-xs" value="${e(defaultEmail)}" placeholder="e.g. name@southerncoast.lk">
                </div>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" id="po-save-print-btn" class="btn-secondary border-sky-300 text-sky-800">
                Save &amp; Print A4
              </button>
              <button type="submit" id="po-save-btn" class="btn-primary px-6">
                Save Purchase Order
              </button>
            </div>
          </form>
        </div>

        <!-- Saved POs List -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h3 class="font-bold text-slate-900">Saved Purchase Orders</h3>
            <input id="po-search" type="search" class="sce-input sm:w-64 py-1.5 text-xs" placeholder="Search PO number or supplier...">
          </div>
          <div class="table-scroll">
            <table class="w-full text-sm min-w-[760px]">
              <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th class="px-4 py-2.5 text-left">PO Number</th>
                  <th class="px-4 py-2.5 text-left">PO Date</th>
                  <th class="px-4 py-2.5 text-left">Date of Delivery</th>
                  <th class="px-4 py-2.5 text-left">Supplier</th>
                  <th class="px-4 py-2.5 text-center">Items</th>
                  <th class="px-4 py-2.5 text-right">Grand Total</th>
                  <th class="px-4 py-2.5 text-left">Prepared By</th>
                  <th class="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody id="po-list-tbody" class="divide-y divide-slate-100"></tbody>
            </table>
          </div>
        </div>
      `;

      const refreshDatalists = () => {
        const supDl = document.getElementById('po-suppliers-list');
        if (supDl) supDl.innerHTML = cachedSuppliers.map((s) => `<option value="${e(s.name)}"></option>`).join('');
        const itemDl = document.getElementById('po-items-list');
        if (itemDl) itemDl.innerHTML = cachedItems.map((i) => `<option value="${e(i.name)}"></option>`).join('');
      };

      const renderLines = () => {
        const tbody = document.getElementById('po-lines-tbody');
        if (!tbody) return;
        tbody.innerHTML = lineItems
          .map(
            (ln, idx) => `
          <tr data-idx="${idx}">
            <td class="px-3 py-2 text-slate-500 font-semibold">${idx + 1}</td>
            <td class="px-2 py-2">
              <input type="text" list="po-items-list" data-field="itemName" class="sce-input py-1.5 text-xs" value="${e(ln.itemName)}" placeholder="Select or type new item">
            </td>
            <td class="px-2 py-2">
              <select data-field="category" class="sce-input py-1.5 text-xs">
                <option value="">-- Category --</option>
                ${cachedCategories
                  .map(
                    (c) => `<option value="${e(c.name)}" ${c.name === ln.category ? 'selected' : ''}>${e(c.name)}</option>`
                  )
                  .join('')}
              </select>
            </td>
            <td class="px-2 py-2">
              <input type="number" step="any" min="0" data-field="qty" class="sce-input py-1.5 text-xs text-right no-spin" value="${e(ln.qty)}" placeholder="0">
            </td>
            <td class="px-2 py-2">
              <input type="number" step="any" min="0" data-field="unitPrice" class="sce-input py-1.5 text-xs text-right no-spin" value="${e(ln.unitPrice)}" placeholder="0.00">
            </td>
            <td class="px-3 py-2 text-right font-bold text-slate-800 line-total-cell">
              ${window.Utils.formatMoney(ln.lineTotal)}
            </td>
            <td class="px-2 py-2 text-center">
              <button type="button" data-action="remove" class="text-rose-500 hover:text-rose-700 font-bold text-lg leading-none" title="Remove row">&times;</button>
            </td>
          </tr>`
          )
          .join('');
        updateGrandTotal();
      };

      const updateGrandTotal = () => {
        const gt = lineItems.reduce((sum, ln) => sum + window.Utils.toNum(ln.lineTotal), 0);
        const el = document.getElementById('po-grand-total');
        if (el) el.textContent = window.Utils.formatMoney(gt);
      };

      const renderList = async (query = '') => {
        const all = await window.db.purchaseOrders.orderBy('id').reverse().toArray();
        const q = window.Utils.norm(query);
        const filtered = q
          ? all.filter(
              (p) =>
                window.Utils.norm(p.poNumber).includes(q) ||
                window.Utils.norm(p.supplierName).includes(q) ||
                window.Utils.norm(p.date).includes(q)
            )
          : all;
        const tbody = document.getElementById('po-list-tbody');
        if (!tbody) return;
        if (filtered.length === 0) {
          tbody.innerHTML = `<tr><td colspan="8" class="px-4 py-8 text-center text-slate-400">No purchase orders found.</td></tr>`;
          return;
        }
        tbody.innerHTML = filtered
          .map((p) => {
            const total = (p.items || []).reduce((s, it) => s + window.Utils.toNum(it.lineTotal), 0);
            return `
            <tr class="hover:bg-slate-50">
              <td class="px-4 py-2.5 font-bold text-[#0b3c4d]">${e(p.poNumber)}</td>
              <td class="px-4 py-2.5 text-slate-600">${e(window.Utils.formatDate(p.date))}</td>
              <td class="px-4 py-2.5 text-slate-700 font-medium">${p.deliveryDate ? e(window.Utils.formatDate(p.deliveryDate)) : '<span class="text-slate-400">—</span>'}</td>
              <td class="px-4 py-2.5 font-medium text-slate-800">${e(p.supplierName)}</td>
              <td class="px-4 py-2.5 text-center">${(p.items || []).length}</td>
              <td class="px-4 py-2.5 text-right font-semibold">${window.Utils.formatMoney(total)}</td>
              <td class="px-4 py-2.5 text-slate-600">${e(p.preparedBy)}</td>
              <td class="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                <button type="button" data-po-print="${p.id}" class="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold">Print</button>
                <button type="button" data-po-edit="${p.id}" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold">Edit</button>
                <button type="button" data-po-del="${p.id}" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold">Del</button>
              </td>
            </tr>`;
          })
          .join('');

        tbody.querySelectorAll('[data-po-print]').forEach((b) => {
          b.addEventListener('click', async () => {
            const po = await window.db.purchaseOrders.get(Number(b.dataset.poPrint));
            if (po) window.PrintEngine.printPO(po);
          });
        });
        tbody.querySelectorAll('[data-po-edit]').forEach((b) => {
          b.addEventListener('click', async () => {
            const po = await window.db.purchaseOrders.get(Number(b.dataset.poEdit));
            if (!po) return;
            editingId = po.id;
            document.getElementById('po-form-heading').textContent = `Edit Purchase Order — ${po.poNumber}`;
            document.getElementById('po-supplier').value = po.supplierName || '';
            document.getElementById('po-address').value = po.supplierAddress || '';
            document.getElementById('po-number').value = po.poNumber || '';
            document.getElementById('po-date').value = po.date || window.Utils.todayISO();
            document.getElementById('po-delivery-date').value = po.deliveryDate || '';
            document.getElementById('po-prepared-by').value = po.preparedBy || window.Auth.getDisplayName();
            document.getElementById('po-notes').value = po.notes || '';
            const c = po.preparedContact || {};
            document.getElementById('po-contact-mobile').value = c.mobile !== undefined ? c.mobile : defaultMobile;
            document.getElementById('po-contact-tel').value = c.telephone !== undefined ? c.telephone : defaultTel;
            document.getElementById('po-contact-email').value = c.email !== undefined ? c.email : defaultEmail;
            lineItems = (po.items || []).map((it) => ({ ...it }));
            if (lineItems.length === 0) lineItems = [emptyLine()];
            renderLines();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          });
        });
        tbody.querySelectorAll('[data-po-del]').forEach((b) => {
          b.addEventListener('click', async () => {
            const id = Number(b.dataset.poDel);
            const po = await window.db.purchaseOrders.get(id);
            if (!po) return;
            const ok = await window.Utils.confirm('Delete Purchase Order', `Delete PO "${po.poNumber}"? This will not affect already-saved GRNs.`, 'Delete', true);
            if (!ok) return;
            await window.db.purchaseOrders.delete(id);
            window.Utils.toast(`PO "${po.poNumber}" deleted.`, 'info');
            renderList(document.getElementById('po-search')?.value || '');
          });
        });
      };

      // Events
      const supInput = document.getElementById('po-supplier');
      supInput.addEventListener('input', () => {
        const match = cachedSuppliers.find((s) => s.name.toLowerCase() === supInput.value.trim().toLowerCase());
        if (match && match.address) {
          document.getElementById('po-address').value = match.address;
        }
      });

      document.getElementById('po-add-supplier-btn').addEventListener('click', () => {
        openQuickAddSupplierModal((saved) => {
          refreshDatalists();
          document.getElementById('po-supplier').value = saved.name;
          document.getElementById('po-address').value = saved.address || '';
        });
      });

      document.getElementById('po-quick-item-btn').addEventListener('click', () => {
        openQuickAddItemModal((saved) => {
          refreshDatalists();
          const blankIdx = lineItems.findIndex((ln) => !ln.itemName.trim());
          if (blankIdx >= 0) {
            lineItems[blankIdx].itemName = saved.name;
            lineItems[blankIdx].category = saved.categoryName || '';
          } else {
            lineItems.push({ itemName: saved.name, category: saved.categoryName || '', qty: '', unitPrice: '', lineTotal: 0 });
          }
          renderLines();
        });
      });

      document.getElementById('po-add-line-btn').addEventListener('click', () => {
        lineItems.push(emptyLine());
        renderLines();
      });

      document.getElementById('po-lines-tbody').addEventListener('input', (ev) => {
        const tr = ev.target.closest('tr[data-idx]');
        if (!tr) return;
        const idx = Number(tr.dataset.idx);
        const field = ev.target.dataset.field;
        if (!field || !lineItems[idx]) return;
        lineItems[idx][field] = ev.target.value;

        if (field === 'itemName') {
          const match = cachedItems.find((i) => i.name.toLowerCase() === ev.target.value.trim().toLowerCase());
          if (match && match.categoryName) {
            lineItems[idx].category = match.categoryName;
            const catSel = tr.querySelector('select[data-field="category"]');
            if (catSel) catSel.value = match.categoryName;
          }
        }

        if (field === 'qty' || field === 'unitPrice') {
          const qty = window.Utils.toNum(lineItems[idx].qty);
          const price = window.Utils.toNum(lineItems[idx].unitPrice);
          lineItems[idx].lineTotal = +(qty * price).toFixed(2);
          const totalCell = tr.querySelector('.line-total-cell');
          if (totalCell) totalCell.textContent = window.Utils.formatMoney(lineItems[idx].lineTotal);
          updateGrandTotal();
        }
      });

      document.getElementById('po-lines-tbody').addEventListener('change', (ev) => {
        const tr = ev.target.closest('tr[data-idx]');
        if (!tr) return;
        const idx = Number(tr.dataset.idx);
        const field = ev.target.dataset.field;
        if (field === 'category' && lineItems[idx]) {
          lineItems[idx].category = ev.target.value;
        }
      });

      document.getElementById('po-lines-tbody').addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-action="remove"]');
        if (!btn) return;
        const tr = btn.closest('tr[data-idx]');
        const idx = Number(tr.dataset.idx);
        if (lineItems.length <= 1) {
          lineItems = [emptyLine()];
        } else {
          lineItems.splice(idx, 1);
        }
        renderLines();
      });

      const savePO = async (andPrint = false) => {
        const supplierName = document.getElementById('po-supplier').value.trim();
        const supplierAddress = document.getElementById('po-address').value.trim();
        const poNumber = document.getElementById('po-number').value.trim();
        const date = document.getElementById('po-date').value;
        const deliveryDate = document.getElementById('po-delivery-date').value;
        const preparedBy = document.getElementById('po-prepared-by').value.trim() || window.Auth.getDisplayName();
        const notes = document.getElementById('po-notes').value.trim();
        const mobile = document.getElementById('po-contact-mobile').value.trim();
        const telephone = document.getElementById('po-contact-tel').value.trim();
        const email = document.getElementById('po-contact-email').value.trim();
        const saveProfile = document.getElementById('po-save-contact-profile')?.checked;

        if (!supplierName || !poNumber || !date) {
          window.Utils.toast('Supplier Name, PO Number, and Date are required.', 'warning');
          return;
        }

        const validItems = lineItems
          .filter((ln) => ln.itemName && ln.itemName.trim())
          .map((ln) => {
            const qty = window.Utils.toNum(ln.qty);
            const unitPrice = window.Utils.toNum(ln.unitPrice);
            return {
              itemName: ln.itemName.trim(),
              category: String(ln.category || '').trim(),
              qty,
              unitPrice,
              lineTotal: +(qty * unitPrice).toFixed(2)
            };
          });

        if (validItems.length === 0) {
          window.Utils.toast('Please add at least one line item.', 'warning');
          return;
        }
        if (validItems.some((it) => it.qty <= 0)) {
          window.Utils.toast('All order quantities must be greater than zero.', 'warning');
          return;
        }

        // Duplicate PO number check
        const dup = await window.db.purchaseOrders.where('poNumber').equals(poNumber).first();
        if (dup && dup.id !== editingId) {
          window.Utils.toast(`PO Number "${poNumber}" already exists.`, 'error');
          return;
        }

        // Save edited contact info back to logged-in user's profile if checked
        if (saveProfile && window.Auth.updateMyContactInfo) {
          await window.Auth.updateMyContactInfo({ mobile, telephone, email });
        }

        // Auto-Save Rule: new supplier & new items saved automatically to Master Data
        await window.DBHelper.upsertSupplier({ name: supplierName, address: supplierAddress });
        for (const it of validItems) {
          await window.DBHelper.upsertItem({ name: it.itemName, categoryName: it.category });
        }
        await loadMasterData();
        refreshDatalists();

        const currentSess = window.Auth.getSession() || {};
        const record = {
          poNumber,
          date,
          deliveryDate,
          supplierName,
          supplierAddress,
          items: validItems,
          preparedBy,
          preparedContact: {
            fullName: preparedBy,
            username: currentSess.username || '',
            role: currentSess.role || '',
            mobile,
            telephone,
            email
          },
          notes,
          updatedAt: new Date().toISOString()
        };

        if (editingId) {
          await window.db.purchaseOrders.update(editingId, record);
          record.id = editingId;
          window.Utils.toast(`Purchase Order "${poNumber}" updated.`, 'success');
        } else {
          record.createdAt = new Date().toISOString();
          record.id = await window.db.purchaseOrders.add(record);
          window.Utils.toast(`Purchase Order "${poNumber}" saved.`, 'success');
        }

        if (andPrint) {
          window.PrintEngine.printPO(record);
        }

        editingId = null;
        lineItems = [emptyLine()];
        document.getElementById('po-form-heading').textContent = 'Create New Purchase Order';
        document.getElementById('po-supplier').value = '';
        document.getElementById('po-address').value = '';
        document.getElementById('po-delivery-date').value = '';
        document.getElementById('po-notes').value = '';
        document.getElementById('po-number').value = await suggestPoNumber();
        document.getElementById('po-date').value = window.Utils.todayISO();
        renderLines();
        renderList(document.getElementById('po-search')?.value || '');
      };

      document.getElementById('po-form').addEventListener('submit', (ev) => {
        ev.preventDefault();
        savePO(false);
      });
      document.getElementById('po-save-print-btn').addEventListener('click', () => savePO(true));
      document.getElementById('po-reset-btn').addEventListener('click', async () => {
        editingId = null;
        lineItems = [emptyLine()];
        const cur = window.Auth.getSession() || {};
        document.getElementById('po-form-heading').textContent = 'Create New Purchase Order';
        document.getElementById('po-supplier').value = '';
        document.getElementById('po-address').value = '';
        document.getElementById('po-delivery-date').value = '';
        document.getElementById('po-notes').value = '';
        document.getElementById('po-prepared-by').value = cur.fullName || '';
        document.getElementById('po-contact-mobile').value = cur.mobile || '';
        document.getElementById('po-contact-tel').value = cur.telephone || '';
        document.getElementById('po-contact-email').value = cur.email || '';
        document.getElementById('po-date').value = window.Utils.todayISO();
        document.getElementById('po-number').value = await suggestPoNumber();
        renderLines();
      });

      document.getElementById('po-search').addEventListener(
        'input',
        window.Utils.debounce((ev) => renderList(ev.target.value), 150)
      );

      renderLines();
      await renderList();
    }
  };
})();
