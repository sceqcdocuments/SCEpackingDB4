/* Southern Coast Exports (Pvt) Ltd - Utility Helpers */
(function () {
  'use strict';

  const Utils = {
    /**
     * Escape HTML special characters to prevent XSS.
     */
    esc(value) {
      if (value === null || value === undefined) return '';
      return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    /**
     * Return local date string YYYY-MM-DD.
     */
    todayISO(date = new Date()) {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    },

    /**
     * Return current local time string HH:MM.
     */
    nowTime(date = new Date()) {
      const h = String(date.getHours()).padStart(2, '0');
      const m = String(date.getMinutes()).padStart(2, '0');
      return `${h}:${m}`;
    },

    /**
     * Format date string YYYY-MM-DD nicely (e.g., 29 Dec 2026).
     */
    formatDate(iso) {
      if (!iso) return '—';
      const parts = String(iso).split('-');
      if (parts.length !== 3) return iso;
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      if (Number.isNaN(d.getTime())) return iso;
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    },

    /**
     * Format number with optional decimals cleanly.
     */
    formatNum(val, decimals = null) {
      const num = Number(val);
      if (!Number.isFinite(num)) return '0';
      if (decimals !== null) {
        return num.toLocaleString('en-US', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals
        });
      }
      return num.toLocaleString('en-US', { maximumFractionDigits: 3 });
    },

    /**
     * Format currency amount (LKR default display without hardcoding symbol inside inputs).
     */
    formatMoney(val) {
      const num = Number(val);
      if (!Number.isFinite(num)) return '0.00';
      return num.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    },

    /**
     * Compute Julian day-of-year (1..366) from a YYYY-MM-DD date string or Date object.
     * Example: 2026-12-29 -> 363
     */
    getDayOfYear(dateInput) {
      let y, m, d;
      if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateInput)) {
        const parts = dateInput.slice(0, 10).split('-').map(Number);
        y = parts[0];
        m = parts[1] - 1;
        d = parts[2];
      } else {
        const dt = dateInput instanceof Date ? dateInput : new Date();
        y = dt.getFullYear();
        m = dt.getMonth();
        d = dt.getDate();
      }
      const utcCurrent = Date.UTC(y, m, d);
      const utcStart = Date.UTC(y, 0, 0);
      return Math.floor((utcCurrent - utcStart) / 86400000);
    },

    /**
     * Generate Julian GRN Number format: YY_<3-digit day-of-year>
     * Example: 2026-12-29 -> "26_363"
     */
    getJulianGrnPrefix(dateInput) {
      let y;
      if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateInput)) {
        y = Number(dateInput.slice(0, 4));
      } else {
        const dt = dateInput instanceof Date ? dateInput : new Date();
        y = dt.getFullYear();
      }
      const yy = String(y).slice(-2);
      const doy = String(this.getDayOfYear(dateInput)).padStart(3, '0');
      return `${yy}_${doy}`;
    },

    /**
     * Generate a unique GRN Number for a date based on existing GRNs in DB.
     * First GRN of the day is exact Julian format e.g. "26_363".
     * Subsequent ones on the same day become "26_363-02", "26_363-03", etc.
     */
    async generateUniqueGrnNumber(dateISO) {
      const base = this.getJulianGrnPrefix(dateISO);
      const existing = await window.db.grns
        .filter((g) => g.grnNumber === base || g.grnNumber.startsWith(base + '-'))
        .toArray();
      if (!existing.some((g) => g.grnNumber === base)) {
        return base;
      }
      let seq = 2;
      while (existing.some((g) => g.grnNumber === `${base}-${String(seq).padStart(2, '0')}`)) {
        seq += 1;
      }
      return `${base}-${String(seq).padStart(2, '0')}`;
    },

    /**
     * Show a floating toast notification.
     */
    toast(message, type = 'info', duration = 3500) {
      const container = document.getElementById('toast-container');
      if (!container) return;
      const palette = {
        success: 'bg-emerald-700 text-white border-emerald-800',
        error: 'bg-rose-700 text-white border-rose-800',
        warning: 'bg-amber-600 text-white border-amber-700',
        info: 'bg-sky-800 text-white border-sky-900'
      };
      const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
      };
      const el = document.createElement('div');
      el.className = `toast-item flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium max-w-sm ${palette[type] || palette.info}`;
      el.innerHTML = `<span class="text-base leading-none">${icons[type] || icons.info}</span><span>${this.esc(message)}</span>`;
      container.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(8px)';
        el.style.transition = 'all 0.25s ease';
        setTimeout(() => el.remove(), 260);
      }, duration);
    },

    /**
     * Lightweight promise-based confirm dialog using the shared modal overlay.
     */
    confirm(title, message, confirmText = 'Confirm', danger = false) {
      return new Promise((resolve) => {
        const backdrop = document.createElement('div');
        backdrop.className = 'fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4 no-print';
        backdrop.innerHTML = `
          <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5">
            <h3 class="text-base font-bold text-slate-900 mb-1.5">${this.esc(title)}</h3>
            <p class="text-sm text-slate-600 mb-5 leading-relaxed">${this.esc(message)}</p>
            <div class="flex justify-end gap-2">
              <button type="button" data-action="cancel" class="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition">Cancel</button>
              <button type="button" data-action="ok" class="px-4 py-2 text-sm font-semibold text-white rounded-xl transition ${danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-sky-700 hover:bg-sky-800'}">${this.esc(confirmText)}</button>
            </div>
          </div>
        `;
        const cleanup = (result) => {
          backdrop.remove();
          resolve(result);
        };
        backdrop.addEventListener('click', (e) => {
          if (e.target === backdrop) cleanup(false);
        });
        backdrop.querySelector('[data-action="cancel"]').addEventListener('click', () => cleanup(false));
        backdrop.querySelector('[data-action="ok"]').addEventListener('click', () => cleanup(true));
        document.body.appendChild(backdrop);
      });
    },

    /**
     * Parse number safely with fallback.
     */
    toNum(value, fallback = 0) {
      const n = Number(value);
      return Number.isFinite(n) ? n : fallback;
    },

    /**
     * Debounce helper for live search inputs.
     */
    debounce(fn, delay = 180) {
      let timer = null;
      return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
      };
    },

    /**
     * Normalize string for case-insensitive matching.
     */
    norm(str) {
      return String(str || '').trim().toLowerCase();
    },

    /**
     * Download text content as a file.
     */
    downloadFile(filename, content, mimeType = 'application/json') {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    /**
     * Escape CSV cell value.
     */
    csvCell(val) {
      const s = val === null || val === undefined ? '' : String(val);
      if (/[",\n\r]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    }
  };

  window.Utils = Utils;
})();
