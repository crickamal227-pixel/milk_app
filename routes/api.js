// routes/api.js
const express      = require('express');
const mongoose     = require('mongoose');
const router       = express.Router();
const Customer     = require('../models/Customer');
const Delivery     = require('../models/Delivery');
const Settings     = require('../models/Settings');
const ExtraProduct = require('../models/ExtraProduct');
const BoothStock   = require('../models/BoothStock');
const { requireAuth, isFirebaseAdminReady, getFirebaseInitError } = require('../middleware/auth');

function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

function requireDb(req, res, next) {
  if (!isDbConnected()) {
    return res.status(503).json({ error: 'MongoDB is not connected yet.' });
  }
  next();
}

// ── PUBLIC CLIENT CONFIG (Loaded from .env / Render env) ─────
router.get('/config', (req, res) => {
  let firebaseConfig = null;
  if (process.env.FIREBASE_WEB_CONFIG) {
    try {
      firebaseConfig = JSON.parse(process.env.FIREBASE_WEB_CONFIG);
    } catch (e) {
      return res.status(500).json({ error: 'Invalid FIREBASE_WEB_CONFIG JSON on server' });
    }
  } else if (process.env.FIREBASE_API_KEY && process.env.FIREBASE_PROJECT_ID) {
    firebaseConfig = {
      apiKey: process.env.FIREBASE_API_KEY,
      authDomain: process.env.FIREBASE_AUTH_DOMAIN || `${process.env.FIREBASE_PROJECT_ID}.firebaseapp.com`,
      projectId: process.env.FIREBASE_PROJECT_ID,
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
      messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || '',
      appId: process.env.FIREBASE_APP_ID || '',
    };
  }
  res.json({ firebaseConfig });
});

// ── HEALTH CHECK (Public — for Render / UptimeRobot / App Test) ──
router.get('/health', (req, res) => {
  res.json({
    ok: true,
    mongoConnected: isDbConnected(),
    firebaseAuthReady: isFirebaseAdminReady(),
    firebaseError: isFirebaseAdminReady() ? null : getFirebaseInitError(),
    timestamp: new Date().toISOString(),
  });
});

// Protect all data endpoints below with Firebase Auth + MongoDB check
router.use(requireAuth);
router.use(requireDb);

// ── CURRENT AUTH USER ────────────────────────────────────────
router.get('/me', (req, res) => {
  res.json({ userId: req.userId, email: req.userEmail });
});

// ── CUSTOMERS ────────────────────────────────────────────────
router.get('/customers', async (req, res) => {
  try {
    res.json(await Customer.find({ userId: req.userId }).sort({ createdAt: 1 }));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/customers', async (req, res) => {
  try {
    const { name, phone, serviceCharge, pricePerLitre, route, clientId } = req.body;
    const c = new Customer({
      userId: req.userId,
      clientId: clientId || '',
      name,
      phone: phone || '',
      serviceCharge: Number(serviceCharge) || 0,
      pricePerLitre: Number(pricePerLitre) || 0,
      route: route || 'Main Route',
    });
    await c.save();
    res.json(c);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.put('/customers/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid customer id' });
    }
    const allowed = {};
    ['name', 'phone', 'serviceCharge', 'pricePerLitre', 'route'].forEach((k) => {
      if (req.body[k] !== undefined) allowed[k] = req.body[k];
    });
    const updated = await Customer.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      allowed,
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: 'Customer not found' });
    res.json(updated);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.delete('/customers/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid customer id' });
    }
    const deleted = await Customer.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!deleted) return res.status(404).json({ error: 'Customer not found' });
    await Delivery.deleteMany({ userId: req.userId, customerId: req.params.id });
    await ExtraProduct.deleteMany({ userId: req.userId, customerId: req.params.id });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── DELIVERIES ───────────────────────────────────────────────
router.get('/deliveries/all', async (req, res) => {
  try {
    res.json(await Delivery.find({ userId: req.userId }).sort({ date: -1 }));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/deliveries', async (req, res) => {
  try {
    const { customerId, date, qty, milkType, items } = req.body;
    if (!mongoose.Types.ObjectId.isValid(customerId)) {
      return res.status(400).json({ error: 'Invalid customerId — sync customer first' });
    }
    const owned = await Customer.exists({ _id: customerId, userId: req.userId });
    if (!owned) return res.status(404).json({ error: 'Customer not found for this account' });

    if (qty === null || qty === undefined) {
      await Delivery.deleteOne({ userId: req.userId, customerId, date });
      return res.json({ deleted: true });
    }
    const update = { userId: req.userId, customerId, date, qty };
    if (milkType !== undefined) update.milkType = milkType;
    update.items = Array.isArray(items) ? items : [];
    const d = await Delivery.findOneAndUpdate(
      { userId: req.userId, customerId, date },
      update,
      { upsert: true, new: true }
    );
    res.json(d);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ── EXTRA PRODUCTS ───────────────────────────────────────────
router.get('/extras', async (req, res) => {
  try {
    const filter = { userId: req.userId };
    if (typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)) {
      filter.date = { $regex: `^${req.query.month}` };
    }
    res.json(await ExtraProduct.find(filter).sort({ date: -1 }));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/extras/all', async (req, res) => {
  try {
    res.json(await ExtraProduct.find({ userId: req.userId }).sort({ date: -1 }));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/extras', async (req, res) => {
  try {
    const { customerId, date, products } = req.body;
    if (!mongoose.Types.ObjectId.isValid(customerId)) {
      return res.status(400).json({ error: 'Invalid customerId — sync customer first' });
    }
    const owned = await Customer.exists({ _id: customerId, userId: req.userId });
    if (!owned) return res.status(404).json({ error: 'Customer not found for this account' });

    if (!products || products.length === 0) {
      await ExtraProduct.deleteOne({ userId: req.userId, customerId, date });
      return res.json({ deleted: true });
    }
    const doc = await ExtraProduct.findOneAndUpdate(
      { userId: req.userId, customerId, date },
      { userId: req.userId, customerId, date, products },
      { upsert: true, new: true }
    );
    res.json(doc);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ── SETTINGS ─────────────────────────────────────────────────
router.get('/settings', async (req, res) => {
  try {
    const settings = await Settings.find({ userId: req.userId });
    const obj = {};
    settings.forEach((s) => { obj[s.key] = s.value; });
    res.json(obj);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/settings', async (req, res) => {
  try {
    const { key, value } = req.body;
    if (typeof key !== 'string' || !key) return res.status(400).json({ error: 'Invalid key' });
    const s = await Settings.findOneAndUpdate(
      { userId: req.userId, key },
      { userId: req.userId, key, value },
      { upsert: true, new: true }
    );
    res.json(s);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ── BOOTH STOCK ──────────────────────────────────────────────
router.get('/booth-stock/all', async (req, res) => {
  try {
    res.json(await BoothStock.find({ userId: req.userId }));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/booth-stock', async (req, res) => {
  try {
    const { date, items } = req.body;
    if (!date) return res.status(400).json({ error: 'Date is required' });
    const doc = await BoothStock.findOneAndUpdate(
      { userId: req.userId, date },
      { userId: req.userId, date, items },
      { upsert: true, new: true }
    );
    res.json(doc);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ── CLOUD BACKUP EXPORT & SYNC (PER USER ID) ─────────────────
router.get('/backup/export', async (req, res) => {
  try {
    const [customers, deliveries, extras, boothRows, settingsRows] = await Promise.all([
      Customer.find({ userId: req.userId }).sort({ createdAt: 1 }),
      Delivery.find({ userId: req.userId }).sort({ date: -1 }),
      ExtraProduct.find({ userId: req.userId }).sort({ date: -1 }),
      BoothStock.find({ userId: req.userId }),
      Settings.find({ userId: req.userId }),
    ]);

    const settings = {};
    settingsRows.forEach((s) => { settings[s.key] = s.value; });
    const boothStock = {};
    boothRows.forEach((b) => { boothStock[b.date] = { date: b.date, items: b.items || {} }; });

    res.json({
      userId: req.userId,
      exportedAt: new Date().toISOString(),
      customers,
      deliveries,
      extras,
      boothStock,
      settings,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/backup/sync', async (req, res) => {
  try {
    const {
      customers = [],
      deliveries = [],
      extras = [],
      boothStock = {},
      milkTypes,
      pricePerLitre,
      paidMonths,
    } = req.body || {};

    const existingCustomers = await Customer.find({ userId: req.userId });
    const byId = new Map(existingCustomers.map((c) => [String(c._id), c]));
    const byClientId = new Map(existingCustomers.filter((c) => c.clientId).map((c) => [c.clientId, c]));
    const byName = new Map(existingCustomers.map((c) => [c.name.trim().toLowerCase(), c]));

    // Map old/local customer IDs to MongoDB ObjectId strings
    const idMap = {};
    for (const raw of customers) {
      if (!raw || !raw.name) continue;
      const oldId = raw._id ? String(raw._id) : '';
      const normName = raw.name.trim().toLowerCase();

      let doc = (oldId && byId.get(oldId))
        || (oldId && byClientId.get(oldId))
        || byName.get(normName);

      if (doc) {
        doc.name = raw.name.trim();
        doc.phone = raw.phone || '';
        doc.route = raw.route || 'Main Route';
        doc.serviceCharge = Number(raw.serviceCharge) || 0;
        doc.pricePerLitre = Number(raw.pricePerLitre) || 0;
        if (oldId && !mongoose.Types.ObjectId.isValid(oldId) && !doc.clientId) {
          doc.clientId = oldId;
        }
        await doc.save();
      } else {
        doc = await Customer.create({
          userId: req.userId,
          clientId: oldId && !mongoose.Types.ObjectId.isValid(oldId) ? oldId : '',
          name: raw.name.trim(),
          phone: raw.phone || '',
          route: raw.route || 'Main Route',
          serviceCharge: Number(raw.serviceCharge) || 0,
          pricePerLitre: Number(raw.pricePerLitre) || 0,
        });
        byId.set(String(doc._id), doc);
        byName.set(normName, doc);
      }

      if (oldId) idMap[oldId] = String(doc._id);
    }

    for (const d of deliveries) {
      if (!d || !d.date || d.qty === null || d.qty === undefined) continue;
      const mappedCid = idMap[String(d.customerId)] || (byId.has(String(d.customerId)) ? String(d.customerId) : null);
      if (!mappedCid) continue;

      const update = {
        userId: req.userId,
        customerId: mappedCid,
        date: d.date,
        qty: d.qty,
        items: Array.isArray(d.items) ? d.items : [],
      };
      if (d.milkType !== undefined) update.milkType = d.milkType;
      await Delivery.findOneAndUpdate(
        { userId: req.userId, customerId: mappedCid, date: d.date },
        update,
        { upsert: true, new: true }
      );
    }

    for (const ex of extras) {
      if (!ex || !ex.date || !Array.isArray(ex.products) || ex.products.length === 0) continue;
      const mappedCid = idMap[String(ex.customerId)] || (byId.has(String(ex.customerId)) ? String(ex.customerId) : null);
      if (!mappedCid) continue;

      await ExtraProduct.findOneAndUpdate(
        { userId: req.userId, customerId: mappedCid, date: ex.date },
        { userId: req.userId, customerId: mappedCid, date: ex.date, products: ex.products },
        { upsert: true, new: true }
      );
    }

    if (boothStock && typeof boothStock === 'object') {
      for (const [dateKey, val] of Object.entries(boothStock)) {
        const date = (val && val.date) || dateKey;
        const items = (val && val.items) || {};
        if (!date) continue;
        await BoothStock.findOneAndUpdate(
          { userId: req.userId, date },
          { userId: req.userId, date, items },
          { upsert: true, new: true }
        );
      }
    }

    if (Array.isArray(milkTypes) && milkTypes.length > 0) {
      await Settings.findOneAndUpdate(
        { userId: req.userId, key: 'milkTypes' },
        { userId: req.userId, key: 'milkTypes', value: milkTypes },
        { upsert: true, new: true }
      );
    }
    if (pricePerLitre !== undefined && pricePerLitre !== null) {
      await Settings.findOneAndUpdate(
        { userId: req.userId, key: 'pricePerLitre' },
        { userId: req.userId, key: 'pricePerLitre', value: Number(pricePerLitre) || 60 },
        { upsert: true, new: true }
      );
    }
    if (paidMonths && typeof paidMonths === 'object') {
      const remappedPaid = {};
      for (const [monthKey, custMap] of Object.entries(paidMonths)) {
        if (!custMap || typeof custMap !== 'object') continue;
        remappedPaid[monthKey] = {};
        for (const [cid, isPaid] of Object.entries(custMap)) {
          const targetCid = idMap[String(cid)] || String(cid);
          if (isPaid) remappedPaid[monthKey][targetCid] = true;
        }
      }
      await Settings.findOneAndUpdate(
        { userId: req.userId, key: 'paidMonths' },
        { userId: req.userId, key: 'paidMonths', value: remappedPaid },
        { upsert: true, new: true }
      );
    }

    res.json({ ok: true, idMap });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

module.exports = router;
