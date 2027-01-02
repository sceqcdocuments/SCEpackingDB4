'use strict';

const { ALLOWED_TABLES, getDb, sendJson, applyCors, authorize, readJsonBody } = require('../_mongo');

module.exports = async function handler(req, res) {
  try {
    applyCors(req, res);
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      return res.end();
    }
    if (req.method !== 'POST') {
      return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    }
    if (!authorize(req, res)) return;

    const payload = await readJsonBody(req);
    if (!payload || payload.app !== 'SouthernCoastPackingDB' || !payload.data) {
      return sendJson(res, 400, { ok: false, error: 'Invalid sync payload.' });
    }

    const db = await getDb();
    const syncedAt = new Date().toISOString();
    const counts = {};

    for (const name of ALLOWED_TABLES) {
      const rows = payload.data[name];
      if (!Array.isArray(rows)) continue;
      const col = db.collection(name);
      await col.deleteMany({});
      if (rows.length > 0) {
        const cleanRows = rows.map((r) => {
          const copy = { ...r };
          delete copy._id;
          return copy;
        });
        await col.insertMany(cleanRows, { ordered: false });
      }
      counts[name] = rows.length;
    }

    await db.collection('_syncMeta').updateOne(
      { _id: 'latest' },
      { $set: { lastSyncAt: syncedAt, counts } },
      { upsert: true }
    );

    return sendJson(res, 200, { ok: true, syncedAt, counts });
  } catch (err) {
    console.error('[api/sync/push] Error:', err);
    return sendJson(res, 500, {
      ok: false,
      error: 'Push failed: ' + (err && err.message ? err.message : String(err))
    });
  }
};
