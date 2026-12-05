// models/Customer.js
const mongoose = require('mongoose');

const CustomerSchema = new mongoose.Schema({
  userId:        { type: String, required: true, index: true },
  clientId:      { type: String, default: '' },
  name:          { type: String, required: true, trim: true },
  phone:         { type: String, default: '' },
  serviceCharge: { type: Number, default: 0 },
  pricePerLitre: { type: Number, default: 0 },
  route:         { type: String, default: 'Main Route', trim: true },
}, { timestamps: true });

module.exports = mongoose.model('Customer', CustomerSchema);

