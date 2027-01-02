/* Southern Coast Exports (Pvt) Ltd - Admin-Only User Management Module */
(function () {
  'use strict';

  window.Modules = window.Modules || {};

  window.Modules.users = {
    title: 'User Management',
    subtitle: 'Admin-only access control for staff accounts and credentials',
    adminOnly: true,

    async render(container) {
      if (!window.Auth.isAdmin()) {
        container.innerHTML = `
          <div class="bg-white rounded-2xl border border-rose-200 p-8 text-center">
            <h3 class="text-lg font-bold text-rose-700">Access Restricted</h3>
            <p class="text-sm text-slate-600 mt-1">Only Administrators can manage user accounts and credentials.</p>
          </div>`;
        return;
      }

      const e = window.Utils.esc;
      const users = await window.db.users.toArray();
      const me = window.Auth.getSession();

      container.innerHTML = `
        <!-- Create User Form -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 mb-6">
          <h3 class="font-bold text-[#0b3c4d] mb-3">Create New User Account</h3>
          <form id="usr-create-form" class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label class="sce-label">Full Name *</label>
                <input id="usr-fullname" type="text" required class="sce-input" placeholder="e.g. Kamal Perera">
              </div>
              <div>
                <label class="sce-label">Username *</label>
                <input id="usr-username" type="text" required class="sce-input" placeholder="e.g. kamal">
              </div>
              <div>
                <label class="sce-label">Password *</label>
                <input id="usr-password" type="password" required minlength="4" class="sce-input" placeholder="Min 4 characters">
              </div>
              <div>
                <label class="sce-label">Role *</label>
                <select id="usr-role" class="sce-input">
                  <option value="User">User (Store Staff)</option>
                  <option value="Costing">Costing (Balance & Traceback Only)</option>
                  <option value="Admin">Admin (Full Access)</option>
                </select>
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <div>
                <label class="sce-label">Mobile Number</label>
                <input id="usr-mobile" type="tel" class="sce-input" placeholder="e.g. +94 77 123 4567">
              </div>
              <div>
                <label class="sce-label">Telephone</label>
                <input id="usr-tel" type="tel" class="sce-input" placeholder="e.g. +94 31 222 3344">
              </div>
              <div>
                <label class="sce-label">Email</label>
                <input id="usr-email" type="email" class="sce-input" placeholder="e.g. user@southerncoast.lk">
              </div>
              <div>
                <button type="submit" class="btn-primary w-full py-2.5">Create User</button>
              </div>
            </div>
          </form>
        </div>

        <!-- Existing Users Table -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200">
            <h3 class="font-bold text-slate-900">Registered Users (${users.length})</h3>
          </div>
          <div class="table-scroll">
            <table class="w-full text-sm min-w-[760px]">
              <thead class="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th class="px-4 py-2.5 text-left">Full Name</th>
                  <th class="px-4 py-2.5 text-left">Username</th>
                  <th class="px-4 py-2.5 text-left">Contact Info</th>
                  <th class="px-4 py-2.5 text-center">Role</th>
                  <th class="px-4 py-2.5 text-center">Status</th>
                  <th class="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${users
                  .map(
                    (u) => `
                  <tr class="hover:bg-slate-50">
                    <td class="px-4 py-2.5 font-semibold text-slate-900">
                      ${e(u.fullName)}
                      ${me && me.id === u.id ? '<span class="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800">You</span>' : ''}
                    </td>
                    <td class="px-4 py-2.5 text-slate-700 font-mono text-xs">${e(u.username)}</td>
                    <td class="px-4 py-2.5 text-xs text-slate-600">
                      ${u.mobile ? `<div>Mob: ${e(u.mobile)}</div>` : ''}
                      ${u.telephone ? `<div>Tel: ${e(u.telephone)}</div>` : ''}
                      ${u.email ? `<div>${e(u.email)}</div>` : ''}
                      ${!u.mobile && !u.telephone && !u.email ? '<span class="text-slate-400">—</span>' : ''}
                    </td>
                    <td class="px-4 py-2.5 text-center">
                      <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        u.role === 'Admin'
                          ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                          : u.role === 'Costing'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-slate-100 text-slate-700'
                      }">${e(u.role)}</span>
                    </td>
                    <td class="px-4 py-2.5 text-center">
                      <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        u.active !== false ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }">${u.active !== false ? 'Active' : 'Disabled'}</span>
                    </td>
                    <td class="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                      <button type="button" data-usr-edit="${u.id}" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold">Edit / Reset Pwd</button>
                      <button type="button" data-usr-toggle="${u.id}" ${me && me.id === u.id ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-40 text-amber-800 text-xs font-semibold">
                        ${u.active !== false ? 'Disable' : 'Enable'}
                      </button>
                      <button type="button" data-usr-del="${u.id}" ${me && me.id === u.id ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-700 text-xs font-semibold">Delete</button>
                    </td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById('usr-create-form').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (!window.Auth.requireAdmin()) return;
        const fullName = document.getElementById('usr-fullname').value.trim();
        const username = document.getElementById('usr-username').value.trim().toLowerCase();
        const password = document.getElementById('usr-password').value;
        const role = document.getElementById('usr-role').value;
        const mobile = document.getElementById('usr-mobile').value.trim();
        const telephone = document.getElementById('usr-tel').value.trim();
        const email = document.getElementById('usr-email').value.trim();

        const allUsers = await window.db.users.toArray();
        const existing = allUsers.find((u) => String(u.username || '').toLowerCase() === username);
        if (existing) {
          window.Utils.toast(`Username "${username}" already exists.`, 'error');
          return;
        }
        const passwordHash = await window.Auth.hashPassword(password);
        await window.db.users.add({
          fullName,
          username,
          passwordHash,
          role,
          mobile,
          telephone,
          email,
          active: true,
          createdAt: new Date().toISOString()
        });
        window.Utils.toast(`User "${fullName}" created.`, 'success');
        this.render(container);
      });

      container.querySelectorAll('[data-usr-edit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const u = users.find((x) => x.id === Number(btn.dataset.usrEdit));
          if (!u) return;
          const root = document.getElementById('modal-root');
          root.innerHTML = `
            <div class="fixed inset-0 z-[110] bg-slate-900/60 flex items-center justify-center p-4">
              <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5">
                <h3 class="font-bold text-[#0b3c4d] mb-3">Edit User — ${e(u.username)}</h3>
                <form id="edit-usr-form" class="space-y-3">
                  <div>
                    <label class="sce-label">Full Name</label>
                    <input id="edit-usr-name" type="text" required class="sce-input" value="${e(u.fullName)}">
                  </div>
                  <div>
                    <label class="sce-label">Role</label>
                    <select id="edit-usr-role" class="sce-input">
                      <option value="User" ${u.role === 'User' ? 'selected' : ''}>User (Store Staff)</option>
                      <option value="Costing" ${u.role === 'Costing' ? 'selected' : ''}>Costing (Balance & Traceback Only)</option>
                      <option value="Admin" ${u.role === 'Admin' ? 'selected' : ''}>Admin (Full Access)</option>
                    </select>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label class="sce-label">Mobile Number</label>
                      <input id="edit-usr-mobile" type="tel" class="sce-input" value="${e(u.mobile || '')}" placeholder="+94 77 ...">
                    </div>
                    <div>
                      <label class="sce-label">Telephone</label>
                      <input id="edit-usr-tel" type="tel" class="sce-input" value="${e(u.telephone || '')}" placeholder="+94 31 ...">
                    </div>
                  </div>
                  <div>
                    <label class="sce-label">Email</label>
                    <input id="edit-usr-email" type="email" class="sce-input" value="${e(u.email || '')}" placeholder="user@southerncoast.lk">
                  </div>
                  <div>
                    <label class="sce-label">New Password (leave blank to keep current)</label>
                    <input id="edit-usr-pwd" type="password" minlength="4" class="sce-input" placeholder="Optional password reset">
                  </div>
                  <div class="flex justify-end gap-2 pt-2">
                    <button type="button" id="edit-usr-cancel" class="btn-secondary text-xs">Cancel</button>
                    <button type="submit" class="btn-primary text-xs">Save Changes</button>
                  </div>
                </form>
              </div>
            </div>`;
          document.getElementById('edit-usr-cancel').addEventListener('click', () => { root.innerHTML = ''; });
          document.getElementById('edit-usr-form').addEventListener('submit', async (ev) => {
            ev.preventDefault();
            if (!window.Auth.requireAdmin()) return;
            const nextRole = document.getElementById('edit-usr-role').value;
            if (u.role === 'Admin' && nextRole !== 'Admin') {
              const adminCount = users.filter((x) => x.role === 'Admin' && x.active !== false).length;
              if (adminCount <= 1) {
                window.Utils.toast('Cannot demote the last active Administrator.', 'error');
                return;
              }
            }
            const updates = {
              fullName: document.getElementById('edit-usr-name').value.trim(),
              role: nextRole,
              mobile: document.getElementById('edit-usr-mobile').value.trim(),
              telephone: document.getElementById('edit-usr-tel').value.trim(),
              email: document.getElementById('edit-usr-email').value.trim()
            };
            const newPwd = document.getElementById('edit-usr-pwd').value;
            if (newPwd) {
              updates.passwordHash = await window.Auth.hashPassword(newPwd);
            }
            await window.db.users.update(u.id, updates);
            root.innerHTML = '';
            window.Utils.toast('User updated.', 'success');
            if (me && me.id === u.id) {
              await window.Auth.restoreSession();
              window.App.updateUserUI();
            }
            this.render(container);
          });
        });
      });

      container.querySelectorAll('[data-usr-toggle]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!window.Auth.requireAdmin()) return;
          const u = users.find((x) => x.id === Number(btn.dataset.usrToggle));
          if (!u) return;
          const nextActive = u.active === false;
          if (!nextActive && u.role === 'Admin') {
            const activeAdmins = users.filter((x) => x.role === 'Admin' && x.active !== false).length;
            if (activeAdmins <= 1) {
              window.Utils.toast('Cannot disable the last active Administrator.', 'error');
              return;
            }
          }
          await window.db.users.update(u.id, { active: nextActive });
          window.Utils.toast(`User "${u.fullName}" ${nextActive ? 'enabled' : 'disabled'}.`, 'info');
          this.render(container);
        });
      });

      container.querySelectorAll('[data-usr-del]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!window.Auth.requireAdmin()) return;
          const u = users.find((x) => x.id === Number(btn.dataset.usrDel));
          if (!u) return;
          if (u.role === 'Admin') {
            const activeAdmins = users.filter((x) => x.role === 'Admin' && x.active !== false).length;
            if (activeAdmins <= 1) {
              window.Utils.toast('Cannot delete the last active Administrator.', 'error');
              return;
            }
          }
          const ok = await window.Utils.confirm('Delete User', `Permanently delete user "${u.fullName}" (${u.username})?`, 'Delete', true);
          if (!ok) return;
          await window.db.users.delete(u.id);
          window.Utils.toast('User deleted.', 'info');
          this.render(container);
        });
      });
    }
  };
})();
