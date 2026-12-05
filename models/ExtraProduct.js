// models/ExtraProduct.js
// Stores extra product purchases per customer per day
// e.g. Panneer 200g at ₹45, Curd 500ml at ₹30, Other Brand Milk 1L at ₹70
const mongoose = require('mongoose');

const ExtraProductSchema = new mongoose.Schema({
  userId:     { type: String, required: true, index: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
  date:       { type: String, required: true },  // 'YYYY-MM-DD'
  products: [
    {
      name:     { type: String, required: true },  // e.g. "Paneer", "Curd", "Arokya Milk"
      qty:      { type: String, default: '' },     // e.g. "200g", "500ml", "1L"
      price:    { type: Number, default: 0 },      // price for this item on this day
    }
  ]
}, { timestamps: true });

ExtraProductSchema.index({ userId: 1, customerId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('ExtraProduct', ExtraProductSchema);
