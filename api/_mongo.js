/**
 * Shared MongoDB Atlas helper for Vercel Serverless Functions.
 * Set MONGODB_URI, SYNC_API_KEY, and (optionally) DB_NAME / CORS_ORIGIN
 * inside Vercel Project Settings -> Environment Variables.
 * NEVER hardcode credentials here.
 */
'use strict';

const crypto = require('crypto');

const DB_NAME = String(process.env.DB_NAME || 'SouthernCoastPackingDB').trim() || 'SouthernCoastPackingDB';
const ALLOWED_TABLES = [
  'users',
  'categories',
  'suppliers',
  'items',
  'purchaseOrders',
  'grns',
  'grnItems',
  'inspections',
  'issues',
  'issueItems',
  'adjustments',
  'settings'
];

// Lazy-load MongoClient inside getDb() so module load never crashes on Vercel
function loadMongoClient() {
  const mod = require('mongodb');
  return mod.MongoClient;
}

async function getDb() {
  const uri = String(process.env.MONGODB_URI || '').trim();
  if (!uri) {
    throw new Error('Missing MONGODB_URI environment variable in Vercel Project Settings.');
  }
  if (!/^mongodb(\+srv)?:\/\//i.test(uri)) {
    throw new Error('MONGODB_URI must start with mongodb:// or mongodb+srv://');
  }

  if (global._sceMongoDb) {
    return global._sceMongoDb;
  }

  const MongoClient = loadMongoClient();
  const client = new MongoClient(uri, {
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 9000,
    connectTimeoutMS: 9000
  });

  try {
    await client.connect();
    const db = client.db(DB_NAME);
    global._sceMongoClient = client;
    global._sceMongoDb = db;
    return db;
  } catch (err) {
    // Never cache a failed client/db — allow next request to retry cleanly
    try {
      await client.close();
    } catch (_) {
      // Ignore close error
    }
    global._sceMongoClient = null;
    global._sceMongoDb = null;
    throw err;
  }
}

function sendJson(res, status, payload) {
  if (res.headersSent) return;
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function applyCors(req, res) {
  try {
    const originCfg = String(process.env.CORS_ORIGIN || '*').trim();
    const reqOrigin = (req.headers && req.headers.origin) || '';
    if (originCfg === '*') {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin || '*');
    } else {
      const allowed = originCfg.split(',').map((s) => s.trim()).filter(Boolean);
      if (allowed.includes(reqOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      } else if (allowed.length > 0) {
        res.setHeader('Access-Control-Allow-Origin', allowed[0]);
      }
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Sync-Key');
  } catch (_) {
    // Ignore CORS header error
  }
}

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getHeader(req, lowerName) {
  if (!req || !req.headers) return '';
  const direct = req.headers[lowerName];
  if (typeof direct === 'string') return direct.trim();
  const key = Object.keys(req.headers).find((k) => k.toLowerCase() === lowerName);
  return key && typeof req.headers[key] === 'string' ? req.headers[key].trim() : '';
}

function authorize(req, res) {
  const expected = String(process.env.SYNC_API_KEY || '').trim();
  if (!expected) {
    sendJson(res, 503, {
      ok: false,
      error: 'SYNC_API_KEY is not configured in Vercel Project Settings -> Environment Variables.'
    });
    return false;
  }
  const provided = getHeader(req, 'x-sync-key');
  if (!provided || !timingSafeEqualStr(provided, expected)) {
    sendJson(res, 401, { ok: false, error: 'Unauthorized: invalid or missing X-Sync-Key.' });
    return false;
  }
  return true;
}

async function readJsonBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return req.body;
    }
    const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body);
    return raw ? JSON.parse(raw) : {};
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(new Error('Invalid JSON request body: ' + err.message));
      }
    });
    req.on('error', reject);
  });
}

module.exports = {
  DB_NAME,
  ALLOWED_TABLES,
  getDb,
  sendJson,
  applyCors,
  authorize,
  readJsonBody
};
