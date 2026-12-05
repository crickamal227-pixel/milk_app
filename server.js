// server.js
require('dotenv').config();
const express   = require('express');
const mongoose  = require('mongoose');
const cors      = require('cors');
const path      = require('path');

const fs        = require('fs');

const app  = express();
const PORT = process.env.PORT || 3000;

// Determine static directory: prefer 'www' (Capacitor webDir) if index.html exists, else 'public'
const staticDir = fs.existsSync(path.join(__dirname, 'www', 'index.html'))
  ? path.join(__dirname, 'www')
  : path.join(__dirname, 'public');

// ── SECURITY HEADERS & MIDDLEWARE ─────────────────────────────
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(cors({
  origin: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.static(staticDir));

// ── API ROUTES ────────────────────────────────────────────────
app.use('/api', require('./routes/api'));

// ── SERVE FRONTEND ────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(staticDir, 'index.html'));
});

// ── START SERVER IMMEDIATELY (Required for Render health checks) ──
app.listen(PORT, () => {
  console.log(`🥛 Milk Delivery Book running at http://localhost:${PORT}`);
  console.log(`   Local URL: http://localhost:${PORT}`);
});

// ── CONNECT MONGO IN BACKGROUND (WITH AUTO-RETRY FOR RENDER) ──
function connectMongoWithRetry() {
  if (!process.env.MONGO_URI) {
    console.warn('⚠️ MONGO_URI is not set in .env');
    return;
  }
  mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 })
    .then(async () => {
      console.log('✅ MongoDB connected');
      const models = [
        require('./models/Customer'),
        require('./models/Delivery'),
        require('./models/ExtraProduct'),
        require('./models/Settings'),
        require('./models/BoothStock'),
      ];
      await Promise.all(models.map((m) => m.syncIndexes().catch((e) => console.warn('Index sync:', e.message))));
    })
    .catch(err => {
      console.warn('⚠️ MongoDB connection notice:', err.message);
      console.warn('   Retrying MongoDB connection in 10s...');
      setTimeout(connectMongoWithRetry, 10000);
    });
}
connectMongoWithRetry();
