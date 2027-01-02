/* Southern Coast Exports (Pvt) Ltd - App Router & Bootstrap */
(function () {
  'use strict';

  const NAV_ITEMS = [
    {
      route: 'dashboard',
      label: 'Dashboard',
      icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/>'
    },
    {
      route: 'po',
      label: 'Purchase Orders',
      icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>'
    },
    {
      route: 'grn',
      label: 'GRN & Inspection',
      icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/>'
    },
    {
      route: 'issue',
      label: 'Issue to Shipment',
      icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"/>'
    },
    {
      route: 'returns',
      label: 'Returns & Damaged',
      icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"/>'
    },
    {
      route: 'traceback',
      label: 'Traceback',
      icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>'
    },
    { divider: true },
    {
      route: 'masterdata',
      label: 'Master Data',
      icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4"/>'
    },
    {
      route: 'users',
      label: 'User Management',
      adminOnly: true,
      icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/>'
    },
    {
      route: 'settings',
      label: 'Settings',
      adminOnly: true,
      icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>'
    }
  ];

  let currentRoute = 'dashboard';

  const App = {
    openSidebar() {
      document.getElementById('app-sidebar')?.classList.remove('-translate-x-full');
      document.getElementById('sidebar-backdrop')?.classList.remove('hidden');
    },

    closeSidebar() {
      document.getElementById('app-sidebar')?.classList.add('-translate-x-full');
      document.getElementById('sidebar-backdrop')?.classList.add('hidden');
    },

    buildSidebar() {
      const nav = document.getElementById('sidebar-nav');
      if (!nav) return;

      const visibleItems = NAV_ITEMS.filter((item) => item.divider || window.Auth.canAccessRoute(item.route));
      // Remove leading, trailing, or consecutive dividers
      const cleanedItems = visibleItems.filter((item, idx, arr) => {
        if (!item.divider) return true;
        if (idx === 0 || idx === arr.length - 1) return false;
        return !arr[idx - 1].divider;
      });
      if (cleanedItems.length > 0 && cleanedItems[cleanedItems.length - 1].divider) {
        cleanedItems.pop();
      }

      nav.innerHTML = cleanedItems
        .map((item) => {
          if (item.divider) {
            return `<div class="my-2 border-t border-white/15"></div>`;
          }
          return `
            <button type="button" data-route="${item.route}" class="nav-item w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left font-medium text-sky-100/90 hover:text-white hover:bg-white/10 transition border-l-[3px] border-transparent ${
              currentRoute === item.route ? 'active' : ''
            }">
              <svg class="w-5 h-5 flex-shrink-0 opacity-90" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">${item.icon}</svg>
              <span class="truncate">${item.label}</span>
            </button>`;
        })
        .join('');

      nav.querySelectorAll('[data-route]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.navigate(btn.dataset.route);
          this.closeSidebar();
        });
      });
    },

    updateUserUI() {
      const user = window.Auth.getSession();
      if (!user) return;
      document.getElementById('sidebar-user-name').textContent = user.fullName;
      document.getElementById('sidebar-user-role').textContent = user.role;
      const initials = user.fullName
        .split(/\s+/)
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      document.getElementById('user-avatar').textContent = initials || 'U';
      const julianBadge = document.getElementById('julian-badge');
      if (julianBadge) {
        julianBadge.textContent = `Today: ${window.Utils.getJulianGrnPrefix(window.Utils.todayISO())}`;
      }
      this.buildSidebar();
    },

    async navigate(route) {
      if (!window.Auth.canAccessRoute(route)) {
        window.Utils.toast('Access denied for your role.', 'error');
        route = 'dashboard';
      }
      const mod = window.Modules && window.Modules[route];
      if (!mod) return;
      currentRoute = route;
      document.getElementById('page-title').textContent = mod.title || route;
      document.getElementById('page-subtitle').textContent = mod.subtitle || 'Southern Coast Exports (Pvt) Ltd';

      // Highlight sidebar
      document.querySelectorAll('#sidebar-nav .nav-item').forEach((el) => {
        el.classList.toggle('active', el.dataset.route === route);
      });
      // Highlight mobile bottom nav
      document.querySelectorAll('.mobile-nav-btn').forEach((el) => {
        const active = el.dataset.route === route;
        el.classList.toggle('text-[#0e6f8c]', active);
        el.classList.toggle('text-slate-500', !active);
      });

      const content = document.getElementById('app-content');
      content.innerHTML = `<div class="p-8 text-center text-sm text-slate-400">Loading...</div>`;
      try {
        await mod.render(content);
      } catch (err) {
        console.error(err);
        content.innerHTML = `<div class="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-6 text-sm">Failed to load module: ${window.Utils.esc(err.message)}</div>`;
      }
      window.scrollTo({ top: 0 });
    },

    showLogin() {
      document.getElementById('login-screen').classList.remove('hidden');
      document.getElementById('app-shell').classList.add('hidden');
      document.getElementById('login-password').value = '';
      document.getElementById('login-error').classList.add('hidden');
    },

    showApp() {
      document.getElementById('login-screen').classList.add('hidden');
      document.getElementById('app-shell').classList.remove('hidden');
      this.updateUserUI();
      this.navigate(currentRoute);
      if (window.CloudSync) {
        window.CloudSync.updateBadge();
        if (navigator.onLine && window.CloudSync.isConfigured() && window.CloudSync.loadConfig().autoSync) {
          window.CloudSync.syncNow({ silent: true });
        }
      }
    },

    bindEvents() {
      document.getElementById('open-sidebar-btn')?.addEventListener('click', () => this.openSidebar());
      document.getElementById('close-sidebar-btn')?.addEventListener('click', () => this.closeSidebar());
      document.getElementById('sidebar-backdrop')?.addEventListener('click', () => this.closeSidebar());

      document.querySelectorAll('.mobile-nav-btn').forEach((btn) => {
        btn.addEventListener('click', () => this.navigate(btn.dataset.route));
      });

      document.getElementById('toggle-login-pwd')?.addEventListener('click', (ev) => {
        const input = document.getElementById('login-password');
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        ev.currentTarget.textContent = show ? 'Hide' : 'Show';
      });

      document.getElementById('login-form')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const errBox = document.getElementById('login-error');
        const resetBtn = document.getElementById('login-reset-admin-btn');
        errBox.classList.add('hidden');
        resetBtn?.classList.add('hidden');
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;
        const remember = document.getElementById('login-remember').checked;
        try {
          await window.Auth.login(username, password, remember);
          currentRoute = 'dashboard';
          this.showApp();
          window.Utils.toast(`Welcome, ${window.Auth.getDisplayName()}!`, 'success', 2500);
        } catch (err) {
          errBox.textContent = err.message || 'Login failed.';
          errBox.classList.remove('hidden');
          if (err && err.code === 'EXISTING_ADMIN_MISMATCH' && resetBtn) {
            try {
              const hasData = await window.DBHelper.hasOperationalData();
              if (!hasData) resetBtn.classList.remove('hidden');
            } catch (_) {
              // Ignore
            }
          }
        }
      });

      document.getElementById('login-reset-admin-btn')?.addEventListener('click', async () => {
        const ok = await window.Utils.confirm(
          'Reset Default Admin',
          'No PO, GRN, or Shipment records exist yet. Reset user accounts to the default Admin (admin / admin123)?',
          'Reset Admin',
          false
        );
        if (!ok) return;
        try {
          await window.DBHelper.resetEmptyDatabase();
          document.getElementById('login-error')?.classList.add('hidden');
          document.getElementById('login-reset-admin-btn')?.classList.add('hidden');
          document.getElementById('login-username').value = 'admin';
          document.getElementById('login-password').value = 'admin123';
          window.Utils.toast('Default Admin restored. Click "Sign In to System".', 'success');
        } catch (err) {
          window.Utils.toast(err.message || 'Could not reset admin.', 'error', 4000);
        }
      });

      document.getElementById('logout-btn')?.addEventListener('click', async () => {
        const ok = await window.Utils.confirm('Sign Out', 'Are you sure you want to sign out?', 'Sign Out', false);
        if (!ok) return;
        window.Auth.logout();
        this.showLogin();
      });
    },

    registerSW() {
      if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      }
    },

    async init() {
      this.bindEvents();
      try {
        await window.DBHelper.initDatabase();
        if (window.CloudSync) window.CloudSync.init();
      } catch (err) {
        console.error('Database initialization failed:', err);
        window.Utils.toast('IndexedDB initialization error: ' + err.message, 'error', 6000);
      }

      const restored = await window.Auth.restoreSession();
      if (restored) {
        this.showApp();
      } else {
        this.showLogin();
      }
      this.registerSW();
    }
  };

  window.App = App;
  document.addEventListener('DOMContentLoaded', () => App.init());
})();
