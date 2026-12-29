'use strict';

const { DB_NAME, getDb, sendJson, applyCors, authorize } = require('./_mongo');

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

    const hasMongoUri = Boolean(String(process.env.MONGODB_URI || '').trim());
    if (!hasMongoUri) {
      return sendJson(res, 503, {
        ok: false,
        error: 'MONGODB_URI environment variable is missing in Vercel Project Settings.',
        hasMongoUri: false,
        hasSyncKey: true
      });
    }

    const db = await getDb();
    await db.command({ ping: 1 });
    const meta = await db.collection('_syncMeta').findOne({ _id: 'latest' });
    return sendJson(res, 200, {
      ok: true,
      database: DB_NAME,
      lastSyncAt: meta ? meta.lastSyncAt : null
    });
  } catch (err) {
    console.error('[api/health] Error:', err);
    return sendJson(res, 500, {
      ok: false,
      error: (err && err.name ? err.name + ': ' : '') + (err && err.message ? err.message : String(err))
    });
  }
};
