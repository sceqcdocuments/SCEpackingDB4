/* Southern Coast Exports (Pvt) Ltd - Authentication & Session Management */
(function () {
  'use strict';

  const SESSION_KEY = 'sce_packing_session_v1';

  /**
   * Pure-JS SHA-256 fallback so password hashing works identically over
   * HTTPS, localhost, HTTP LAN (192.168.x.x), and file:// URLs.
   */
  function sha256Fallback(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    let result = '';
    const words = [];
    const utf8 = unescape(encodeURIComponent(ascii));
    const asciiBitLength = utf8.length * 8;

    let hash = (sha256Fallback.h = sha256Fallback.h || []);
    let k = (sha256Fallback.k = sha256Fallback.k || []);
    let primeCounter = k.length;

    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) {
          isComposite[i] = candidate;
        }
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }

    let padded = utf8 + '\x80';
    while ((padded.length % 64) - 56) padded += '\x00';
    for (let i = 0; i < padded.length; i++) {
      const j = padded.charCodeAt(i);
      if (j >> 8) return '';
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;

    const h = hash.slice(0, 8);
    for (let j = 0; j < words.length; ) {
      const w = words.slice(j, (j += 16));
      const oldHash = h.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];
        const a = h[0];
        const e = h[4];
        const temp1 =
          h[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & h[5]) ^ (~e & h[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        const temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & h[1]) ^ (a & h[2]) ^ (h[1] & h[2]));

        h.unshift((temp1 + temp2) | 0);
        h[4] = (h[4] + temp1) | 0;
        h.pop();
      }
      for (let i = 0; i < 8; i++) {
        h[i] = (h[i] + oldHash[i]) | 0;
      }
    }

    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (h[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  async function hashPassword(password) {
    const salted = `SCE_PACKING_SALT_2026::${String(password)}`;
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      try {
        const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(salted));
        return Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      } catch (_) {
        // Fallback below
      }
    }
    return sha256Fallback(salted);
  }

  const Auth = {
    currentUser: null,

    hashPassword,

    getSession() {
      if (this.currentUser) return this.currentUser;
      try {
        const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
        if (raw) {
          this.currentUser = JSON.parse(raw);
          return this.currentUser;
        }
      } catch (_) {
        // Ignore parse error
      }
      return null;
    },

    async restoreSession() {
      const saved = this.getSession();
      if (!saved || !saved.id) return null;
      const user = await window.db.users.get(saved.id);
      if (!user || user.active === false) {
        this.logout();
        return null;
      }
      this.currentUser = {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        mobile: user.mobile || '',
        telephone: user.telephone || '',
        email: user.email || ''
      };
      return this.currentUser;
    },

    async login(username, password, remember = false) {
      // Ensure database initialization & default Admin seeding finished before checking credentials
      if (window.DBHelper && typeof window.DBHelper.initDatabase === 'function') {
        await window.DBHelper.initDatabase();
      }

      const cleanUser = String(username || '').trim().toLowerCase();
      if (!cleanUser || !password) {
        throw new Error('Please enter both username and password.');
      }

      // Use toArray() scan instead of index equalsIgnoreCase for maximum cross-browser / file:// reliability
      const allUsers = await window.db.users.toArray();
      const user = allUsers.find((u) => String(u.username || '').trim().toLowerCase() === cleanUser);
      if (!user) {
        throw new Error('Invalid username or password.');
      }
      if (user.active === false) {
        throw new Error('This account has been disabled. Please contact an Administrator.');
      }

      const inputHash = await hashPassword(password);
      const matchesHash = user.passwordHash && String(user.passwordHash).toLowerCase() === inputHash.toLowerCase();
      const matchesLegacyPlain = !user.passwordHash && user.password && String(user.password) === String(password);

      if (!matchesHash && !matchesLegacyPlain) {
        // Helpful message if an older SouthernCoastPackingDB already exists with a different admin password
        if (cleanUser === 'admin' && password === 'admin123') {
          const err = new Error(
            'An existing "admin" account with a different password was found in this browser\'s local database. If this is a first-time setup with no data yet, click "Reset Default Admin" below.'
          );
          err.code = 'EXISTING_ADMIN_MISMATCH';
          throw err;
        }
        throw new Error('Invalid username or password.');
      }

      // Upgrade legacy plaintext user record to hashed password transparently
      if (matchesLegacyPlain && !matchesHash) {
        await window.db.users.update(user.id, { passwordHash: inputHash });
      }

      const session = {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        mobile: user.mobile || '',
        telephone: user.telephone || '',
        email: user.email || '',
        loginAt: new Date().toISOString()
      };
      this.currentUser = session;
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      if (remember) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
      return session;
    },

    async updateMyContactInfo({ mobile = '', telephone = '', email = '' }) {
      const s = this.getSession();
      if (!s || !s.id) return null;
      const updates = {
        mobile: String(mobile || '').trim(),
        telephone: String(telephone || '').trim(),
        email: String(email || '').trim()
      };
      await window.db.users.update(s.id, updates);
      this.currentUser = { ...s, ...updates };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(this.currentUser));
      if (localStorage.getItem(SESSION_KEY)) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(this.currentUser));
      }
      return this.currentUser;
    },

    logout() {
      this.currentUser = null;
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
    },

    isAdmin() {
      const u = this.getSession();
      return !!u && u.role === 'Admin';
    },

    isCosting() {
      const u = this.getSession();
      return !!u && u.role === 'Costing';
    },

    canAccessRoute(route) {
      const u = this.getSession();
      if (!u) return false;
      if (u.role === 'Admin') return true;
      if (u.role === 'Costing') {
        return route === 'dashboard' || route === 'traceback';
      }
      return route !== 'users' && route !== 'settings';
    },

    /**
     * Strict async check against IndexedDB for sensitive Admin-only operations
     * (e.g., Clear All Data, Settings changes, User Management).
     */
    async verifyAdminPassword(password) {
      const s = this.getSession();
      if (!s || s.role !== 'Admin' || !s.id) {
        throw new Error('Administrator access required.');
      }
      const user = await window.db.users.get(s.id);
      if (!user || user.active === false || user.role !== 'Admin') {
        throw new Error('Administrator account is invalid or disabled.');
      }
      if (!password) {
        throw new Error('Please enter your Administrator password to confirm.');
      }
      const inputHash = await hashPassword(password);
      if (String(user.passwordHash || '').toLowerCase() !== inputHash.toLowerCase()) {
        throw new Error('Incorrect Administrator password.');
      }
      return true;
    },

    getDisplayName() {
      const u = this.getSession();
      return u ? u.fullName : '';
    },

    requireAdmin() {
      if (!this.isAdmin()) {
        window.Utils.toast('Administrator access required.', 'error');
        return false;
      }
      return true;
    }
  };

  window.Auth = Auth;
})();
