# StepLux Enterprise Multi-Vendor Marketplace Guide

Welcome to the enterprise-grade multi-vendor marketplace version of StepLux. This project features a Next.js (App Router) + React + Tailwind CSS client coupled with a Node.js + Express.js + TypeScript server.

---

## 🛠️ Tech Stack & Architecture

- **Frontend**: Next.js 14, React 18, TypeScript, Tailwind CSS, Lucide icons
- **Backend**: Node.js, Express, TypeScript, JWT sessions, OTP verification
- **Database Integration**: PostgreSQL (transactional), MongoDB (catalog & logs), Redis (caching)
- **High-Fidelity Mock Mode**: If live connection strings are omitted, the backend auto-swaps to an in-memory/JSON local database file repository under `/backend/data/`. This enables full functionality (auth, checkout, analytics, dashboards) out-of-the-box.
- **Simulators**: Integrated 3D Secure bank OTP simulators for Stripe/Razorpay credit cards, plus console OTP dispatch triggers.

---

## 📂 Project Directory Structure

```text
beginner-footwear-ecommerce/
├── backend/                       # Node.js + Express + TypeScript Server
│   ├── data/                      # Local JSON Mock database files (auto-generated)
│   ├── src/
│   │   ├── config/                # Db connection managers & caches
│   │   ├── controllers/           # Route logic (Auth, Product, Order, Vendor, Admin)
│   │   ├── middleware/            # JWT auth, role validation
│   │   ├── models/                # Schema definitions and data repositories
│   │   ├── routes/                # Express router endpoints mapping
│   │   ├── utils/                 # Invoicing, forecasting, and sentiment helpers
│   │   └── server.ts              # Express initialization & seeding
│   ├── tsconfig.json
│   └── package.json
│
├── frontend/                      # Next.js Client
│   ├── src/
│   │   ├── app/                   # App Router views (Marketplace, Details, Cart, Checkout, dashboards)
│   │   ├── components/            # Sticky Header, Voice Search, AI Chatbot, Footer
│   │   ├── context/               # Global state contexts (Session, Cart, Wishlist, Compare)
│   │   └── globals.css            # Stylesheets, Dark/Light modes tokens
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   └── package.json
│
├── docker-compose.yml             # Spins up PostgreSQL, MongoDB, Redis containers
└── PROJECT_GUIDE_ENTERPRISE.md    # Documentation guide (this file)
```

---

## 🏁 Setup & Launch Guide

### Step 1: Spin Up Infrastructure (Optional)
To run the project with live PostgreSQL, MongoDB, and Redis engines, make sure Docker is running and execute:
```bash
docker-compose up -d
```
*Note: If you do not have Docker installed, the application will fallback to mock file-based database adapters automatically.*

### Step 2: Configure Environment Variables
Copy `.env.example` to a new `.env` file in the root folder. You can configure live database credentials or leave them blank to use local mock databases.

### Step 3: Run the Express Backend
1. Open a terminal and navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Boot the backend server in developer watch mode:
   ```bash
   npm run dev
   ```
   *The backend will boot on `http://localhost:5000` and seed initial catalog items.*

### Step 4: Run the Next.js Frontend
1. Open a new terminal and navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Boot the Next.js developer server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` in your web browser.

---

## 🔐 Testing Credentials & Shortcuts

Use the following shortcuts to test user roles and features immediately:

### 1. User Accounts & Login
- **Platform Administrator**:
  - Email: `admin@marketplace.com`
  - Password: `admin123`
- **Verified Nike Merchant**:
  - Email: `nike.store@nike.com`
  - Password: `seller123`
- **Customer Account**:
  - Email: `jane@gmail.com`
  - Password: `user123`
- **Developer Login Shortcut**:
  - Click the **"Developer Vendor"** button on the Login modal to load credentials automatically.
- **OTP Bypass**: For any signup or login verification, enter the code `123456` or check the backend terminal for the log output.

### 2. Credit Card Payments Simulation
- When choosing Stripe or Razorpay credit checkout, use card `4111 2222 3333 4444`.
- For simulated bank SMS verification, enter OTP `987654` or check your terminal logs.

---

## 🤖 AI and Marketing Features Tested

1. **AI Chatbot**: Available in the bottom right corner of pages. Answers queries regarding shipments, return scheduling, and payment methods.
2. **AI Sentiment Analysis**: Submitting a product review triggers a rule-based parser that classifies review text as `positive`, `negative`, or `neutral` with active smile/frown visual indicators.
3. **AI Description Generator**: Inside product details and vendor create portals, click the "Generate AI Pitch" button to generate product sales copy.
4. **Voice Search**: Clicking the microphone icon inside the navbar allows vocal search queries using the Web Speech API.
5. **Sales Forecasting**: Inside the seller portal, the overview dashboard generates simulated monthly trends (Q3 forecast) based on historical sales volume.
