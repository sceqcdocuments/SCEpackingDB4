/* Southern Coast Exports (Pvt) Ltd - Dexie.js IndexedDB Database & Seeds */
(function () {
  'use strict';

  const db = new Dexie('SouthernCoastPackingDB');

  db.version(1).stores({
    users: '++id, &username, fullName, role, active',
    categories: '++id, &name',
    suppliers: '++id, &name, address',
    items: '++id, &name, categoryId',
    purchaseOrders: '++id, &poNumber, date, supplierName, preparedBy',
    grns: '++id, &grnNumber, receivingDate, poNumber, supplierName, invoiceNo, inspectionComplete',
    grnItems: '++id, grnId, itemName, category, lotNumber, receivedQty, balanceQty, inspectionSaved',
    inspections: '++id, grnId, grnItemId, grnNumber, date, materialReceived',
    issues: '++id, issuedDate, shipmentName, invoiceNumber, requestedBy, issuedBy',
    issueItems: '++id, issueId, grnId, grnItemId, lotNumber, itemName, issuedQty',
    adjustments: '++id, date, type, issueId, grnId, lotNumber, itemName, qty, reason',
    settings: '&key'
  });

  window.db = db;

  const DEFAULT_CATEGORIES = [
    'Vacuum bags',
    'Inner Polythene(HDPE bags)',
    'Corrugated Cartons',
    'Styrofoam (Poly) boxes',
    'Foil bags',
    'foil Sheets',
    'Green paper',
    'Gel Ice',
    'Dip-mat sheet(White paper)',
    'other'
  ];

  const DEFAULT_SETTINGS = {
    grn: {
      key: 'grn',
      label: 'GRN Receipts',
      documentRef: 'SCE/FORM/81-01',
      issueNo: '01',
      issuedDate: '20th DECEMBER 2026',
      revisionNo: '00',
      revisedDate: '',
      approvedBy: 'MD'
    },
    inspection: {
      key: 'inspection',
      label: 'Packing Material Inspection Report (Footer)',
      documentRef: 'SCE/ FORM/55',
      issueNo: '01',
      issuedDate: '1 ST, AUGUST  2021',
      revisionNo: '01',
      revisedDate: '21st DECEMBER 2026',
      approvedBy: 'MD'
    },
    issue: {
      key: 'issue',
      label: 'Shipment Issue Note',
      documentRef: 'SCE/FORM/81-02',
      issueNo: '01',
      issuedDate: '20th DECEMBER 2026',
      revisionNo: '00',
      revisedDate: '',
      approvedBy: 'MD'
    }
  };

  let initPromise = null;

  /**
   * Ensure default Admin user, Categories, and Document Control Settings exist.
   * Safe to call multiple times (memoized promise prevents race conditions).
   */
  function initDatabase() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      await db.open();

      // Seed default Admin user if no users exist, or repair a legacy/broken admin record
      const allUsers = await db.users.toArray();
      if (allUsers.length === 0) {
        const adminHash = await window.Auth.hashPassword('admin123');
        await db.users.add({
          username: 'admin',
          fullName: 'System Administrator',
          passwordHash: adminHash,
          role: 'Admin',
          active: true,
          createdAt: new Date().toISOString()
        });
      } else {
        const hexSha256 = /^[a-f0-9]{64}$/i;
        for (const u of allUsers) {
          const updates = {};
          if (!u.passwordHash || !hexSha256.test(String(u.passwordHash))) {
            // Migrate legacy plaintext `password` field if present, else repair admin to admin123
            if (u.password) {
              updates.passwordHash = await window.Auth.hashPassword(String(u.password));
            } else if (String(u.username || '').toLowerCase() === 'admin') {
              updates.passwordHash = await window.Auth.hashPassword('admin123');
            }
          }
          if (u.active === undefined) {
            updates.active = true;
          }
          if (Object.keys(updates).length > 0) {
            await db.users.update(u.id, updates);
          }
        }
      }

      // Seed default categories if empty
      const catCount = await db.categories.count();
      if (catCount === 0) {
        for (const name of DEFAULT_CATEGORIES) {
          try {
            await db.categories.add({ name });
          } catch (_) {
            // Ignore duplicate
          }
        }
      }

      // Seed default document control settings if missing
      for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
        const existing = await db.settings.get(key);
        if (!existing) {
          await db.settings.put({ ...value });
        }
      }
    })();
    initPromise.catch(() => {
      // Allow retry if open failed transiently
      initPromise = null;
    });
    return initPromise;
  }

  /**
   * Check whether the database has any operational records (PO, GRN, Issue).
   */
  async function hasOperationalData() {
    await initDatabase();
    const [po, grn, iss] = await Promise.all([
      db.purchaseOrders.count(),
      db.grns.count(),
      db.issues.count()
    ]);
    return po + grn + iss > 0;
  }

  /**
   * Safely reset local users/db back to fresh defaults ONLY when no operational records exist.
   */
  async function resetEmptyDatabase() {
    const hasData = await hasOperationalData();
    if (hasData) {
      throw new Error('Cannot reset because Purchase Orders, GRNs, or Shipment Issues already exist.');
    }
    await db.users.clear();
    initPromise = null;
    await initDatabase();
  }

  /**
   * Auto-save helpers used by PO & GRN modules.
   */
  async function upsertSupplier({ name, address = '', contact = '' }) {
    const cleanName = String(name || '').trim();
    if (!cleanName) return null;
    const all = await db.suppliers.toArray();
    const existing = all.find((s) => s.name.trim().toLowerCase() === cleanName.toLowerCase());
    if (existing) {
      const nextAddr = String(address || '').trim();
      const nextContact = String(contact || '').trim();
      const updates = {};
      if (nextAddr && !existing.address) updates.address = nextAddr;
      if (nextContact && !existing.contact) updates.contact = nextContact;
      if (Object.keys(updates).length > 0) {
        await db.suppliers.update(existing.id, updates);
        return { ...existing, ...updates };
      }
      return existing;
    }
    const id = await db.suppliers.add({
      name: cleanName,
      address: String(address || '').trim(),
      contact: String(contact || '').trim()
    });
    return { id, name: cleanName, address: String(address || '').trim(), contact: String(contact || '').trim() };
  }

  async function upsertCategory(categoryName) {
    const cleanName = String(categoryName || '').trim();
    if (!cleanName) return null;
    const all = await db.categories.toArray();
    const existing = all.find((c) => c.name.trim().toLowerCase() === cleanName.toLowerCase());
    if (existing) return existing;
    const id = await db.categories.add({ name: cleanName });
    return { id, name: cleanName };
  }

  async function upsertItem({ name, categoryName = '', uom = 'pcs' }) {
    const cleanName = String(name || '').trim();
    if (!cleanName) return null;
    let cat = null;
    if (categoryName) {
      cat = await upsertCategory(categoryName);
    }
    const all = await db.items.toArray();
    const existing = all.find((i) => i.name.trim().toLowerCase() === cleanName.toLowerCase());
    if (existing) {
      const updates = {};
      if (cat && !existing.categoryId) updates.categoryId = cat.id;
      if (uom && !existing.uom) updates.uom = uom;
      if (Object.keys(updates).length > 0) {
        await db.items.update(existing.id, updates);
        return { ...existing, ...updates };
      }
      return existing;
    }
    const id = await db.items.add({
      name: cleanName,
      categoryId: cat ? cat.id : null,
      uom: String(uom || 'pcs').trim() || 'pcs',
      notes: ''
    });
    return { id, name: cleanName, categoryId: cat ? cat.id : null, uom: String(uom || 'pcs').trim() || 'pcs' };
  }

  async function getDocSettings(key) {
    const saved = await db.settings.get(key);
    return saved ? { ...DEFAULT_SETTINGS[key], ...saved } : { ...DEFAULT_SETTINGS[key] };
  }

  /**
   * Retrieve all stock batches sorted strictly by FIFO (oldest receivingDate, GRN number, id).
   */
  async function getFifoBatches({ onlyAvailable = false, itemName = null } = {}) {
    const [grns, grnItems] = await Promise.all([db.grns.toArray(), db.grnItems.toArray()]);
    const grnMap = new Map(grns.map((g) => [g.id, g]));

    let rows = grnItems
      .map((gi) => {
        const grn = grnMap.get(gi.grnId);
        if (!grn) return null;
        return {
          ...gi,
          grnNumber: grn.grnNumber,
          receivingDate: grn.receivingDate,
          supplierName: grn.supplierName,
          poNumber: grn.poNumber,
          invoiceNo: grn.invoiceNo
        };
      })
      .filter(Boolean);

    if (onlyAvailable) {
      rows = rows.filter((r) => Number(r.balanceQty) > 0);
    }
    if (itemName) {
      const target = String(itemName).trim().toLowerCase();
      rows = rows.filter((r) => String(r.itemName || '').trim().toLowerCase() === target);
    }

    rows.sort((a, b) => {
      const dateCmp = String(a.receivingDate || '').localeCompare(String(b.receivingDate || ''));
      if (dateCmp !== 0) return dateCmp;
      const grnCmp = String(a.grnNumber || '').localeCompare(String(b.grnNumber || ''));
      if (grnCmp !== 0) return grnCmp;
      return (a.id || 0) - (b.id || 0);
    });

    return rows;
  }

  /**
   * Export entire IndexedDB contents as JSON backup (Admin only).
   */
  async function exportBackupJSON() {
    if (!window.Auth || !window.Auth.isAdmin()) {
      throw new Error('Administrator access required.');
    }
    const tables = db.tables.map((t) => t.name);
    const dump = {
      app: 'SouthernCoastPackingDB',
      exportedAt: new Date().toISOString(),
      version: 1,
      data: {}
    };
    for (const name of tables) {
      dump.data[name] = await db.table(name).toArray();
    }
    return JSON.stringify(dump, null, 2);
  }

  /**
   * Restore JSON backup into IndexedDB (Admin only; replaces existing data).
   */
  async function importBackupJSON(jsonText) {
    if (!window.Auth || !window.Auth.isAdmin()) {
      throw new Error('Administrator access required.');
    }
    const parsed = JSON.parse(jsonText);
    if (!parsed || parsed.app !== 'SouthernCoastPackingDB' || !parsed.data) {
      throw new Error('Invalid backup file format.');
    }
    const tables = db.tables;
    await db.transaction('rw', tables, async () => {
      for (const table of tables) {
        const rows = parsed.data[table.name];
        if (Array.isArray(rows)) {
          await table.clear();
          if (rows.length > 0) {
            await table.bulkPut(rows);
          }
        }
      }
    });
  }

  /**
   * Admin-only: clear all operational transaction data, and optionally clear
   * Master Data items/suppliers (resets categories to defaults).
   * Always preserves User accounts and Document Control Settings.
   */
  async function clearAllData({ includeMasterData = false } = {}) {
    if (!window.Auth || !window.Auth.isAdmin()) {
      throw new Error('Administrator access required to clear data.');
    }
    const txTables = [
      db.purchaseOrders,
      db.grns,
      db.grnItems,
      db.inspections,
      db.issues,
      db.issueItems,
      db.adjustments
    ];
    const targetTables = includeMasterData
      ? [...txTables, db.items, db.suppliers, db.categories]
      : txTables;

    await db.transaction('rw', targetTables, async () => {
      for (const tbl of targetTables) {
        await tbl.clear();
      }
      if (includeMasterData) {
        for (const name of DEFAULT_CATEGORIES) {
          await db.categories.add({ name });
        }
      }
    });
  }

  /**
   * Return record counts for Settings Data Management summary.
   */
  async function getDataCounts() {
    const [pos, grns, grnItems, inspections, issues, issueItems, adjustments, items, suppliers, categories] =
      await Promise.all([
        db.purchaseOrders.count(),
        db.grns.count(),
        db.grnItems.count(),
        db.inspections.count(),
        db.issues.count(),
        db.issueItems.count(),
        db.adjustments.count(),
        db.items.count(),
        db.suppliers.count(),
        db.categories.count()
      ]);
    return { pos, grns, grnItems, inspections, issues, issueItems, adjustments, items, suppliers, categories };
  }

  window.DBHelper = {
    DEFAULT_CATEGORIES,
    DEFAULT_SETTINGS,
    initDatabase,
    hasOperationalData,
    resetEmptyDatabase,
    clearAllData,
    getDataCounts,
    upsertSupplier,
    upsertCategory,
    upsertItem,
    getDocSettings,
    getFifoBatches,
    exportBackupJSON,
    importBackupJSON
  };
})();
