/* Southern Coast Exports (Pvt) Ltd - Editable Master Data Module */
(function () {
  'use strict';

  window.Modules = window.Modules || {};

  let activeTab = 'categories';

  window.Modules.masterdata = {
    title: 'Master Data',
    subtitle: 'Manage Packing Material Categories, Items, and Suppliers',

    async render(container) {
      const e = window.Utils.esc;

      const [categories, items, suppliers] = await Promise.all([
        window.db.categories.toArray(),
        window.db.items.toArray(),
        window.db.suppliers.toArray()
      ]);

      categories.sort((a, b) => a.name.localeCompare(b.name));
      suppliers.sort((a, b) => a.name.localeCompare(b.name));
      const catMap = new Map(categories.map((c) => [c.id, c.name]));
      items.sort((a, b) => a.name.localeCompare(b.name));

      const tabBtn = (id, label, count) => `
        <button type="button" data-md-tab="${id}" class="px-4 py-2.5 text-sm font-bold rounded-xl transition ${
          activeTab === id
            ? 'bg-[#0b3c4d] text-white shadow'
            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
        }">
          ${label} <span class="ml-1 px-1.5 py-0.5 rounded-full text-[11px] ${activeTab === id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}">${count}</span>
        </button>`;

      let panelHtml = '';

      if (activeTab === 'categories') {
        panelHtml = `
          <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 mb-5">
            <h4 class="font-bold text-[#0b3c4d] mb-3">Add New Category</h4>
            <form id="md-cat-form" class="flex flex-col sm:flex-row gap-3">
              <input id="md-cat-name" type="text" required class="sce-input flex-1" placeholder="e.g. Labels & Stickers">
              <button type="submit" class="btn-primary px-6">Add Category</button>
            </form>
          </div>
          <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div class="table-scroll">
              <table class="w-full text-sm">
                <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th class="px-4 py-2.5 text-left w-12">#</th>
                    <th class="px-4 py-2.5 text-left">Category Name</th>
                    <th class="px-4 py-2.5 text-left">Inspection Sample Rule</th>
                    <th class="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${categories
                    .map((c, idx) => {
                      const s = window.InspectionRules.getDefaultSampleSize(c.name);
                      return `
                      <tr class="hover:bg-slate-50">
                        <td class="px-4 py-2.5 text-slate-400 font-semibold">${idx + 1}</td>
                        <td class="px-4 py-2.5 font-semibold text-slate-900">${e(c.name)}</td>
                        <td class="px-4 py-2.5">
                          ${s ? `<span class="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-xs font-bold">${e(s)}</span>` : `<span class="text-xs text-slate-400">Manual</span>`}
                        </td>
                        <td class="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                          <button type="button" data-cat-edit="${c.id}" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold">Edit</button>
                          <button type="button" data-cat-del="${c.id}" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold">Delete</button>
                        </td>
                      </tr>`;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
      } else if (activeTab === 'items') {
        panelHtml = `
          <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 mb-5">
            <h4 class="font-bold text-[#0b3c4d] mb-3">Add Packing Material Item</h4>
            <form id="md-item-form" class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div class="sm:col-span-5">
                <label class="sce-label">Item Name *</label>
                <input id="md-item-name" type="text" required class="sce-input" placeholder="e.g. 10kg Styrofoam Box">
              </div>
              <div class="sm:col-span-4">
                <label class="sce-label">Category *</label>
                <select id="md-item-cat" required class="sce-input">
                  <option value="">-- Select category --</option>
                  ${categories.map((c) => `<option value="${c.id}">${e(c.name)}</option>`).join('')}
                </select>
              </div>
              <div class="sm:col-span-1">
                <label class="sce-label">Unit</label>
                <input id="md-item-uom" type="text" class="sce-input" value="pcs">
              </div>
              <div class="sm:col-span-2">
                <button type="submit" class="btn-primary w-full py-2.5">Add Item</button>
              </div>
            </form>
          </div>
          <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div class="table-scroll">
              <table class="w-full text-sm min-w-[600px]">
                <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th class="px-4 py-2.5 text-left w-12">#</th>
                    <th class="px-4 py-2.5 text-left">Item Name</th>
                    <th class="px-4 py-2.5 text-left">Category</th>
                    <th class="px-4 py-2.5 text-left">Unit</th>
                    <th class="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${
                    items.length
                      ? items
                          .map(
                            (it, idx) => `
                        <tr class="hover:bg-slate-50">
                          <td class="px-4 py-2.5 text-slate-400 font-semibold">${idx + 1}</td>
                          <td class="px-4 py-2.5 font-semibold text-slate-900">${e(it.name)}</td>
                          <td class="px-4 py-2.5 text-slate-600">${e(catMap.get(it.categoryId) || '—')}</td>
                          <td class="px-4 py-2.5 text-slate-600">${e(it.uom || 'pcs')}</td>
                          <td class="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                            <button type="button" data-item-edit="${it.id}" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold">Edit</button>
                            <button type="button" data-item-del="${it.id}" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold">Delete</button>
                          </td>
                        </tr>`
                          )
                          .join('')
                      : `<tr><td colspan="5" class="px-4 py-8 text-center text-slate-400">No items added yet. Items added via PO or GRN also appear here automatically.</td></tr>`
                  }
                </tbody>
              </table>
            </div>
          </div>
        `;
      } else {
        panelHtml = `
          <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 mb-5">
            <h4 class="font-bold text-[#0b3c4d] mb-3">Add New Supplier</h4>
            <form id="md-sup-form" class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div class="sm:col-span-4">
                <label class="sce-label">Supplier Name *</label>
                <input id="md-sup-name" type="text" required class="sce-input" placeholder="e.g. Ceylon Poly Packaging">
              </div>
              <div class="sm:col-span-4">
                <label class="sce-label">Address</label>
                <input id="md-sup-addr" type="text" class="sce-input" placeholder="Full address">
              </div>
              <div class="sm:col-span-2">
                <label class="sce-label">Contact</label>
                <input id="md-sup-contact" type="text" class="sce-input" placeholder="Phone / Email">
              </div>
              <div class="sm:col-span-2">
                <button type="submit" class="btn-primary w-full py-2.5">Add Supplier</button>
              </div>
            </form>
          </div>
          <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div class="table-scroll">
              <table class="w-full text-sm min-w-[640px]">
                <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th class="px-4 py-2.5 text-left w-12">#</th>
                    <th class="px-4 py-2.5 text-left">Supplier Name</th>
                    <th class="px-4 py-2.5 text-left">Address</th>
                    <th class="px-4 py-2.5 text-left">Contact</th>
                    <th class="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${
                    suppliers.length
                      ? suppliers
                          .map(
                            (s, idx) => `
                        <tr class="hover:bg-slate-50">
                          <td class="px-4 py-2.5 text-slate-400 font-semibold">${idx + 1}</td>
                          <td class="px-4 py-2.5 font-semibold text-slate-900">${e(s.name)}</td>
                          <td class="px-4 py-2.5 text-slate-600">${e(s.address || '—')}</td>
                          <td class="px-4 py-2.5 text-slate-600">${e(s.contact || '—')}</td>
                          <td class="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                            <button type="button" data-sup-edit="${s.id}" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold">Edit</button>
                            <button type="button" data-sup-del="${s.id}" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold">Delete</button>
                          </td>
                        </tr>`
                          )
                          .join('')
                      : `<tr><td colspan="5" class="px-4 py-8 text-center text-slate-400">No suppliers added yet. Suppliers entered in PO or GRN also appear here automatically.</td></tr>`
                  }
                </tbody>
              </table>
            </div>
          </div>
        `;
      }

      container.innerHTML = `
        <div class="flex flex-wrap gap-2 mb-5">
          ${tabBtn('categories', 'Categories', categories.length)}
          ${tabBtn('items', 'Packing Items', items.length)}
          ${tabBtn('suppliers', 'Suppliers', suppliers.length)}
        </div>
        ${panelHtml}
      `;

      // Tab switching
      container.querySelectorAll('[data-md-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTab = btn.dataset.mdTab;
          this.render(container);
        });
      });

      // Category handlers
      document.getElementById('md-cat-form')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const name = document.getElementById('md-cat-name').value.trim();
        if (!name) return;
        await window.DBHelper.upsertCategory(name);
        window.Utils.toast(`Category "${name}" saved.`, 'success');
        this.render(container);
      });
      container.querySelectorAll('[data-cat-edit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cat = categories.find((c) => c.id === Number(btn.dataset.catEdit));
          if (!cat) return;
          const root = document.getElementById('modal-root');
          root.innerHTML = `
            <div class="fixed inset-0 z-[110] bg-slate-900/60 flex items-center justify-center p-4">
              <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-sm w-full p-5">
                <h3 class="font-bold text-[#0b3c4d] mb-3">Edit Category</h3>
                <form id="edit-cat-form" class="space-y-3">
                  <input id="edit-cat-val" type="text" required class="sce-input" value="${e(cat.name)}">
                  <div class="flex justify-end gap-2">
                    <button type="button" id="edit-cat-cancel" class="btn-secondary text-xs">Cancel</button>
                    <button type="submit" class="btn-primary text-xs">Save</button>
                  </div>
                </form>
              </div>
            </div>`;
          document.getElementById('edit-cat-cancel').addEventListener('click', () => { root.innerHTML = ''; });
          document.getElementById('edit-cat-form').addEventListener('submit', async (ev) => {
            ev.preventDefault();
            const next = document.getElementById('edit-cat-val').value.trim();
            if (!next) return;
            await window.db.categories.update(cat.id, { name: next });
            root.innerHTML = '';
            window.Utils.toast('Category updated.', 'success');
            this.render(container);
          });
        });
      });
      container.querySelectorAll('[data-cat-del]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const cat = categories.find((c) => c.id === Number(btn.dataset.catDel));
          if (!cat) return;
          const ok = await window.Utils.confirm('Delete Category', `Delete category "${cat.name}"?`, 'Delete', true);
          if (!ok) return;
          await window.db.categories.delete(cat.id);
          window.Utils.toast('Category deleted.', 'info');
          this.render(container);
        });
      });

      // Item handlers
      document.getElementById('md-item-form')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const name = document.getElementById('md-item-name').value.trim();
        const categoryId = Number(document.getElementById('md-item-cat').value);
        const uom = document.getElementById('md-item-uom').value.trim() || 'pcs';
        if (!name || !categoryId) return;
        const cat = categories.find((c) => c.id === categoryId);
        await window.DBHelper.upsertItem({ name, categoryName: cat ? cat.name : '', uom });
        window.Utils.toast(`Item "${name}" saved.`, 'success');
        this.render(container);
      });
      container.querySelectorAll('[data-item-edit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const it = items.find((x) => x.id === Number(btn.dataset.itemEdit));
          if (!it) return;
          const root = document.getElementById('modal-root');
          root.innerHTML = `
            <div class="fixed inset-0 z-[110] bg-slate-900/60 flex items-center justify-center p-4">
              <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5">
                <h3 class="font-bold text-[#0b3c4d] mb-3">Edit Item</h3>
                <form id="edit-item-form" class="space-y-3">
                  <div>
                    <label class="sce-label">Item Name</label>
                    <input id="edit-item-name" type="text" required class="sce-input" value="${e(it.name)}">
                  </div>
                  <div>
                    <label class="sce-label">Category</label>
                    <select id="edit-item-cat" class="sce-input">
                      ${categories.map((c) => `<option value="${c.id}" ${c.id === it.categoryId ? 'selected' : ''}>${e(c.name)}</option>`).join('')}
                    </select>
                  </div>
                  <div>
                    <label class="sce-label">Unit</label>
                    <input id="edit-item-uom" type="text" class="sce-input" value="${e(it.uom || 'pcs')}">
                  </div>
                  <div class="flex justify-end gap-2">
                    <button type="button" id="edit-item-cancel" class="btn-secondary text-xs">Cancel</button>
                    <button type="submit" class="btn-primary text-xs">Save</button>
                  </div>
                </form>
              </div>
            </div>`;
          document.getElementById('edit-item-cancel').addEventListener('click', () => { root.innerHTML = ''; });
          document.getElementById('edit-item-form').addEventListener('submit', async (ev) => {
            ev.preventDefault();
            await window.db.items.update(it.id, {
              name: document.getElementById('edit-item-name').value.trim(),
              categoryId: Number(document.getElementById('edit-item-cat').value),
              uom: document.getElementById('edit-item-uom').value.trim() || 'pcs'
            });
            root.innerHTML = '';
            window.Utils.toast('Item updated.', 'success');
            this.render(container);
          });
        });
      });
      container.querySelectorAll('[data-item-del]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const it = items.find((x) => x.id === Number(btn.dataset.itemDel));
          if (!it) return;
          const ok = await window.Utils.confirm('Delete Item', `Delete item "${it.name}" from Master Data?`, 'Delete', true);
          if (!ok) return;
          await window.db.items.delete(it.id);
          window.Utils.toast('Item deleted.', 'info');
          this.render(container);
        });
      });

      // Supplier handlers
      document.getElementById('md-sup-form')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const name = document.getElementById('md-sup-name').value.trim();
        const address = document.getElementById('md-sup-addr').value.trim();
        const contact = document.getElementById('md-sup-contact').value.trim();
        if (!name) return;
        await window.DBHelper.upsertSupplier({ name, address, contact });
        window.Utils.toast(`Supplier "${name}" saved.`, 'success');
        this.render(container);
      });
      container.querySelectorAll('[data-sup-edit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = suppliers.find((x) => x.id === Number(btn.dataset.supEdit));
          if (!s) return;
          const root = document.getElementById('modal-root');
          root.innerHTML = `
            <div class="fixed inset-0 z-[110] bg-slate-900/60 flex items-center justify-center p-4">
              <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5">
                <h3 class="font-bold text-[#0b3c4d] mb-3">Edit Supplier</h3>
                <form id="edit-sup-form" class="space-y-3">
                  <div>
                    <label class="sce-label">Supplier Name</label>
                    <input id="edit-sup-name" type="text" required class="sce-input" value="${e(s.name)}">
                  </div>
                  <div>
                    <label class="sce-label">Address</label>
                    <textarea id="edit-sup-addr" rows="2" class="sce-input">${e(s.address || '')}</textarea>
                  </div>
                  <div>
                    <label class="sce-label">Contact</label>
                    <input id="edit-sup-contact" type="text" class="sce-input" value="${e(s.contact || '')}">
                  </div>
                  <div class="flex justify-end gap-2">
                    <button type="button" id="edit-sup-cancel" class="btn-secondary text-xs">Cancel</button>
                    <button type="submit" class="btn-primary text-xs">Save</button>
                  </div>
                </form>
              </div>
            </div>`;
          document.getElementById('edit-sup-cancel').addEventListener('click', () => { root.innerHTML = ''; });
          document.getElementById('edit-sup-form').addEventListener('submit', async (ev) => {
            ev.preventDefault();
            await window.db.suppliers.update(s.id, {
              name: document.getElementById('edit-sup-name').value.trim(),
              address: document.getElementById('edit-sup-addr').value.trim(),
              contact: document.getElementById('edit-sup-contact').value.trim()
            });
            root.innerHTML = '';
            window.Utils.toast('Supplier updated.', 'success');
            this.render(container);
          });
        });
      });
      container.querySelectorAll('[data-sup-del]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const s = suppliers.find((x) => x.id === Number(btn.dataset.supDel));
          if (!s) return;
          const ok = await window.Utils.confirm('Delete Supplier', `Delete supplier "${s.name}" from Master Data?`, 'Delete', true);
          if (!ok) return;
          await window.db.suppliers.delete(s.id);
          window.Utils.toast('Supplier deleted.', 'info');
          this.render(container);
        });
      });
    }
  };
})();
