// models/Delivery.js
const mongoose = require('mongoose');

// One document per user, per customer, per date
const DeliverySchema = new mongoose.Schema({
  userId:     { type: String, required: true, index: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
  date:       { type: String, required: true },   // 'YYYY-MM-DD'
  qty:        { type: mongoose.Schema.Types.Mixed }, // number or 'skip'
  milkType:   { type: String, default: '' },      // primary milk brand id
  items: [
    {
      milkType: { type: String, default: '' },
      name:     { type: String, default: '' },
      qty:      { type: Number, default: 0 },
    }
  ],
}, { timestamps: true });

DeliverySchema.index({ userId: 1, customerId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Delivery', DeliverySchema);
