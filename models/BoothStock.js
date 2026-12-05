// models/BoothStock.js
const mongoose = require('mongoose');

// Daily booth stock record per user
const BoothStockSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  date:   { type: String, required: true }, // 'YYYY-MM-DD'
  items:  { type: mongoose.Schema.Types.Mixed, default: {} } // { [milkTypeId]: { received: Number, self: Number, damaged: Number } }
}, { timestamps: true });

BoothStockSchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('BoothStock', BoothStockSchema);
