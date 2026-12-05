# 🥛 Milk Delivery Book — Setup Guide

## What you need
1. A computer (Windows/Mac/Linux) that stays ON while your father uses the app
2. Node.js installed (free): https://nodejs.org  → download "LTS" version
3. MongoDB — choose ONE option:

---

## Option A: FREE Cloud MongoDB (Easiest — no local install needed)
1. Go to https://www.mongodb.com/cloud/atlas
2. Sign up free → Create a free cluster
3. Click "Connect" → "Connect your application"
4. Copy the connection string (looks like):
   `mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/milkbook`
5. Paste it into the `.env` file (see below)

## Option B: Local MongoDB (works without internet)
1. Download MongoDB Community: https://www.mongodb.com/try/download/community
2. Install and start it
3. Your connection string is: `mongodb://localhost:27017/milkbook`

---

## Setup Steps

### 1. Open Terminal / Command Prompt in this folder

### 2. Edit the `.env` file
```
MONGO_URI=your_connection_string_here
PORT=3000
```

### 3. Install packages (only once)
```bash
npm install
```

### 4. Start the server
```bash
npm start
```
You will see:
```
✅ MongoDB connected
🥛 Milk Delivery Book running at http://localhost:3000
```

### 5. Open the app
- On the same computer: open browser → http://localhost:3000
- On your father's phone (same WiFi): 
  Find your computer's IP address:
  - Windows: run `ipconfig` → look for IPv4 Address e.g. 192.168.1.5
  - Mac/Linux: run `ifconfig` or `ip addr`
  Then open on phone: http://192.168.1.5:3000

---

## All data is saved in MongoDB — it will NEVER be lost when closing the app!

## To auto-start when computer boots
Install PM2: `npm install -g pm2`
Then: `pm2 start server.js --name milkbook`
Then: `pm2 startup` and follow the instructions

---
## Files in this project
```
milkapp/
├── server.js          ← Main server
├── .env               ← Your MongoDB URL goes here
├── package.json       ← Dependencies list
├── models/
│   ├── Customer.js    ← Customer data structure
│   ├── Delivery.js    ← Daily delivery records
│   └── Settings.js    ← Price & paid status
├── routes/
│   └── api.js         ← All API endpoints
└── public/
    └── index.html     ← The full app (Tamil + English)
```
