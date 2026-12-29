'use strict';

const { ALLOWED_TABLES, getDb, sendJson, applyCors, authorize } = require('../_mongo');

module.exports = async function handler(req, res) {
  try {
    applyCors(req, res);
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      return res.end();
    }
    if (req.method !== 'GET') {
      return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    }
    if (!authorize(req, res)) return;

    const db = await getDb();
    const data = {};
    for (const name of ALLOWED_TABLES) {
      data[name] = await db.collection(name).find({}, { projection: { _id: 0 } }).toArray();
    }
    const meta = await db.collection('_syncMeta').findOne({ _id: 'latest' });
    return sendJson(res, 200, {
      ok: true,
      app: 'SouthernCoastPackingDB',
      syncedAt: meta ? meta.lastSyncAt : new Date().toISOString(),
      data
    });
  } catch (err) {
    console.error('[api/sync/pull] Error:', err);
    return sendJson(res, 500, {
      ok: false,
      error: 'Pull failed: ' + (err && err.message ? err.message : String(err))
    });
  }
};
