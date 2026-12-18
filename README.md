# FinFlow — Personal Finance & Multi-Wallet Manager

**FinFlow** is a full-stack **MERN** application for managing personal finances across multiple accounts (Bank, Cash, Credit Card, and UPI). Users can track income, expenses, inter-wallet transfers, monthly category budgets, and spending analytics in one dashboard—backed by **MongoDB Atlas** and a clean **Express 5 + React 19** architecture.

Built as a practical take-home software engineering submission for the **Software Developer Intern** assessment at **Frigga Cloud Labs**.

---

## Problem Statement

People commonly spread money across bank accounts, UPI wallets, credit cards, and cash, which makes it hard to answer basic questions:

- *How much money do I actually have across all accounts?*
- *Are transfers between my own accounts distorting my monthly income/expense totals?*
- *Which categories are close to exceeding my monthly budget?*

FinFlow solves this by keeping wallet balances synchronized with every transaction (including balance rollbacks on deletion), **excluding internal transfers** from cash-flow and spending analytics via MongoDB aggregation pipelines, and surfacing real-time **Budget vs. Actual** progress.

---

## Features & Functionality

### Core Workflows
- **Multi-Wallet Management:** Create, list, and delete wallets (`bank`, `cash`, `credit`, `upi`) with opening balances and INR (`₹`) formatting.
- **Income, Expense & Transfer Transactions:**
  - Automatically increments balance for `income` and decrements balance for `expense`.
  - **Inter-wallet transfers:** Requires a distinct destination wallet, deducts from source, and credits destination.
  - **Rollback on delete:** Deleting any transaction automatically reverts the associated wallet balance change(s).
  - Supports optional recurring flag (`isRecurring`) and notes.
- **Multi-Filter Transaction History:** Filter transactions by **month (`YYYY-MM`)**, **wallet** (matches both source and destination for transfers), **type**, and **category**.
- **Monthly Budgets (Upsert):** Set or update a spending limit per `{ category, month }`, enforced by a unique compound MongoDB index. Delete budgets when no longer needed.
- **Analytics Dashboard:**
  - 4 KPI cards: **Total Balance** (with wallet count), **Monthly Income**, **Monthly Expense**, and **Net Cash Flow**.
  - **Spending by Category** bar chart (built with Recharts, lazy-loaded for faster initial load).
  - **Budget vs. Actual** progress bars with color thresholds (green `< 80%`, amber `≥ 80%`, red `≥ 100%`).
  - **Recurring Activity** snapshot for the selected month.
- **Validation & Error Handling:**
  - Client-side validation for required fields, positive amounts, and distinct transfer wallets.
  - Centralized Express error middleware mapping Mongoose `CastError` (`400`), `ValidationError` (`400`), duplicate key `11000` (`409`), and server errors (`500`) to consistent `{ success: false, message }` JSON responses.
  - Friendly global error banner in the UI when the backend is offline or returns `4xx`/`5xx`.

---

## Technologies Used

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Vite 8, Axios, Recharts 3, Lucide React, CSS Custom Properties, Oxlint |
| **Backend** | Node.js (v22), Express 5, Mongoose 9, CORS, dotenv, nodemon |
| **Database** | MongoDB Atlas (Cloud M0 Cluster) |
| **Testing** | Node.js built-in test runner (`node:test`), `node:assert/strict`, built-in `fetch` |
| **AI Tooling** | Code0 VS Code Extension (`frigga.code0`) |
| **Version Control** | Git & GitHub (`development` → `testing` → `main` branch workflow) |

---

## Application Architecture

```mermaid
flowchart LR
    U["User (Browser)"] --> FE["React + Vite Frontend<br/>(frontend/src/)"]
    FE -- "Axios REST API (JSON)" --> BE["Express 5 Server<br/>(backend/server.js)"]
    BE --> MW["Middleware<br/>(CORS, JSON, errorHandler)"]
    BE --> RT["Routes<br/>wallets | transactions | budgets | dashboard"]
    RT --> CT["Controllers<br/>Validation, $inc updates, Aggregations"]
    CT --> MD["Mongoose 9 Models<br/>Wallet | Transaction | Budget"]
    MD --> DB[("MongoDB Atlas<br/>(finflow database)")]
```

### Project Structure

```text
finflow-wallet-manager/
├── backend/
│   ├── controllers/
│   │   ├── budgetController.js       # List, upsert, and delete monthly budgets
│   │   ├── dashboardController.js    # MongoDB aggregation pipelines for summary KPIs
│   │   ├── transactionController.js  # Filtered list, atomic balance updates, delete rollback
│   │   └── walletController.js       # List, create, and delete wallets
│   ├── middleware/
│   │   └── errorHandler.js           # Centralized 400 / 409 / 500 error responses
│   ├── models/
│   │   ├── Budget.js                 # Unique compound index on { category, month }
│   │   ├── Transaction.js            # Income / expense / transfer schema (min: 0.01)
│   │   └── Wallet.js                 # Account schema (bank, cash, credit, upi)
│   ├── routes/
│   │   ├── budgetRoutes.js
│   │   ├── dashboardRoutes.js
│   │   ├── transactionRoutes.js
│   │   └── walletRoutes.js
│   ├── tests/
│   │   └── api.test.js               # End-to-end API test suite (node:test)
│   ├── .env.example                  # Placeholder env template
│   ├── package.json
│   └── server.js                     # Express app entry point & Atlas connection
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── BudgetProgress.jsx    # Color-coded Budget vs. Actual bars
│   │   │   ├── BudgetsView.jsx       # Upsert & delete monthly budgets
│   │   │   ├── SpendingChart.jsx     # Lazy-loaded Recharts BarChart
│   │   │   ├── SummaryCards.jsx      # 4 monthly KPI cards
│   │   │   ├── TransactionsView.jsx  # Add/filter/delete transactions & transfers
│   │   │   └── WalletsView.jsx       # Create & manage wallets
│   │   ├── services/
│   │   │   └── api.js                # Axios client & error extractor
│   │   ├── utils/
│   │   │   └── format.js             # INR currency, date, month, progressTone helpers
│   │   ├── App.jsx                   # Layout, navigation, month selector, shared refresh
│   │   └── App.css / index.css       # Light fintech theme styling
│   ├── .env.example                  # Placeholder API URL template
│   └── package.json
├── screenshots/                      # UI screenshots / demo assets (add before submitting)
├── .gitignore
└── README.md
```

---

## REST API Endpoints

All successful responses follow `{ "success": true, "data": ... }` (health check returns `{ "status": "ok", "message": "FinFlow API is running" }`). Errors return `{ "success": false, "message": "..." }`.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | API health check |
| `GET` | `/api/wallets` | List all wallets (newest first) |
| `POST` | `/api/wallets` | Create a new wallet (`name`, `type`, `balance`, `currency`) |
| `DELETE` | `/api/wallets/:id` | Delete a wallet by ID (`404` if missing, `400` if invalid ID) |
| `GET` | `/api/transactions` | List transactions (optional filters: `walletId`, `type`, `category`, `month=YYYY-MM`). `walletId` matches both source and destination wallets for transfers. |
| `POST` | `/api/transactions` | Create income, expense, or transfer (validates before mutating balances; uses `$inc` with rollback on failure) |
| `DELETE` | `/api/transactions/:id` | Delete a transaction and revert its wallet balance change(s) |
| `GET` | `/api/budgets` | List budgets (optional filter: `month=YYYY-MM`) |
| `POST` | `/api/budgets` | Upsert monthly limit for `{ category, month }` |
| `DELETE` | `/api/budgets/:id` | Delete a budget by ID (`404` if missing) |
| `GET` | `/api/dashboard/summary?month=YYYY-MM` | Aggregated `totalBalance`, `walletCount`, `monthlyIncome`, `monthlyExpense`, `netCashFlow`, `categoryBreakdown`, `budgetComparison`, and `upcomingRecurring` (**transfers excluded** from income/expense totals) |

---

## Setup & Installation

### Prerequisites
- **Node.js** v20+ (v22 recommended for built-in `node:test` and `fetch`)
- **npm**
- A **MongoDB Atlas** cluster (free M0 tier works) and connection string

### 1. Clone the Repository
```bash
git clone https://github.com/iamharshhhh/finflow-wallet-manager.git
cd finflow-wallet-manager
```

### 2. Backend Setup
```bash
cd backend
npm install
```

Create `backend/.env` (copy from `backend/.env.example`) and add your MongoDB Atlas URI:
```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/finflow?retryWrites=true&w=majority
```

> **Security note:** `backend/.env` and `node_modules/` are ignored via `.gitignore`. Never commit real credentials.

### 3. Frontend Setup
Open a new terminal in the repository root:
```bash
cd frontend
npm install
```

Optionally create `frontend/.env` from `frontend/.env.example` (defaults to `http://localhost:5000/api` if omitted):
```env
VITE_API_URL=http://localhost:5000/api
```

---

## Running the Application

Start the backend and frontend in two separate terminals:

**Terminal 1 — Backend (`http://localhost:5000`):**
```bash
cd backend
npm run dev
```
Expected output: `MongoDB connected` and `Server running on http://localhost:5000`.

**Terminal 2 — Frontend (`http://localhost:5173`):**
```bash
cd frontend
npm run dev
```
Open the URL printed by Vite in your browser.

**Production Build & Lint (Frontend):**
```bash
cd frontend
npm run build
npm run lint
```
Verified output: `vite build` succeeds cleanly and `oxlint` reports `0 warnings and 0 errors`.

---

## Testing & Verification

### Automated Backend API Tests
With the backend server running (`cd backend && npm run dev`), execute the end-to-end test suite in a second terminal:

```bash
cd backend
npm test
```

The suite (`backend/tests/api.test.js`) uses isolated test records (`2099-01` and UUID-suffixed names), compares dashboard deltas against a baseline, and automatically deletes every created test document in `after()`.

**Verified test run (8/8 passing against live MongoDB Atlas):**
```text
▶ FinFlow API end-to-end
  ✔ returns a healthy status (1.8728ms)
  ✔ creates two wallets and lists them (600.8545ms)
  ✔ applies income and expense changes to the wallet balance (1644.0399ms)
  ✔ transfers between wallets and rejects invalid transfers (621.4743ms)
  ✔ aggregates income, expense, and category spending without transfers (76.1951ms)
  ✔ upserts a budget and compares spending against its updated limit (313.6939ms)
  ✔ reverts transfer balances when the transfer is deleted (393.0473ms)
  ✔ returns the expected validation and not-found statuses (138.8792ms)
✔ FinFlow API end-to-end (5656.4533ms)
ℹ tests 8
ℹ suites 1
ℹ pass 8
ℹ fail 0
```

### Live Demo
- **Backend API:** *(Add deployed Render URL if deployed)*
- **Frontend App:** *(Add deployed Vercel URL if deployed)*

---

## Screenshots

> Add your screenshots to the `screenshots/` folder with the filenames below (or update the paths):

- **Dashboard View** — `screenshots/dashboard.png`
- **Wallets Management** — `screenshots/wallets.png`
- **Transactions & Transfers** — `screenshots/transactions.png`
- **Monthly Budgets** — `screenshots/budgets.png`

---

## AI Development Experience (Code0 VS Code Extension)

I used the **Code0 VS Code Extension (`frigga.code0`)** throughout development as a structured coding assistant while keeping full ownership of architecture review, edge-case testing, and bug fixing. Below are **4 specific tasks** completed with Code0:

### Task 1: Mongoose Data Models & Schema Validation
- **How Code0 helped:** Generated `Wallet.js`, `Transaction.js`, and `Budget.js` inside `backend/models/` with CommonJS exports, timestamps, enums, `min` constraints, and a compound unique index.
- **What I independently verified:** Inspected all three schemas to confirm `amount` enforces `min: 0.01`, `Budget.month` validates `YYYY-MM` with regex, and `{ category: 1, month: 1 }` has a unique index. Verified `backend/.env` stayed gitignored and not committed.
- **Outcome:** Clean, validated data models connected to MongoDB Atlas with no schema issues.

### Task 2: Dashboard Summary Aggregation Pipeline & Budget Delete API
- **How Code0 helped:** Built `backend/controllers/dashboardController.js` using MongoDB `Wallet.aggregate` and `Transaction.aggregate` (`$facet`) pipelines, mounted `/api/dashboard/summary` in `server.js`, added `DELETE /api/budgets/:id`, and created `backend/.env.example`.
- **What I independently verified:** Ran `node --check` and route-load verification under Express 5 / Mongoose 9, checked that `transfer` transactions are excluded from `monthlyIncome`, `monthlyExpense`, and `categoryBreakdown`, confirmed invalid `month` returns `400`, confirmed invalid ObjectIds return `400`, and noted two minor polish items (`percentUsed` floating-point formatting handled in the UI, and `_id` omitted from `budgetComparison` since `/api/budgets` supplies `_id` for deletes). Also added `.code0/` to `.gitignore` to keep the public repo clean.
- **Outcome:** Fast, accurate monthly aggregations and full budget CRUD cleanup with zero impact on `backend/.env`.

### Task 3: React + Vite Frontend Implementation
- **How Code0 helped:** Scaffolded the complete `frontend/src/` UI—Axios API service (`api.js`), INR formatting utilities, KPI cards, lazy-loaded Recharts spending chart, wallet/transaction/budget views, responsive styling, and `frontend/.env.example`.
- **What I independently verified & fixed:** Ran `npm run build` and `npm run lint` (`oxlint`), then reviewed each component against the backend API contract. Caught and fixed **3 real issues**:
  1. Clearing `<input type="month">` could send `month=""`, triggering a `400` from the backend — added a guard in `App.jsx` and reset stale category filters when switching months.
  2. The category dropdown in `TransactionsView.jsx` derived options from already-filtered rows, shrinking to a single option after filtering — fixed by tracking `categoryOptions` in `App.jsx` and stripping empty query parameters.
  3. Moved `progressTone` out of `BudgetProgress.jsx` into `utils/format.js` to resolve the `react(only-export-components)` lint warning.
- **Outcome:** Production build passes cleanly (`dist/` built in ~3s) with `oxlint` reporting **0 warnings and 0 errors**.

### Task 4: Automated End-to-End API Test Suite (`node:test`)
- **How Code0 helped:** Created `backend/tests/api.test.js` using Node 22's built-in `node:test`, `node:assert/strict`, and `fetch` (zero extra dependencies) and wired `"test"` in `backend/package.json`.
- **What I independently verified & fixed:** Reviewed the generated test logic before running it and caught a **real mismatch bug**: the expense transaction used `EXPENSE_CATEGORY` while the budget upsert used a separate `BUDGET_CATEGORY` constant, which would have caused the `budgetComparison` assertions (`spent: 150`, `remaining: 450`, `percentUsed: 25`) to fail. Unified both to `EXPENSE_CATEGORY` and removed the deleted `transferId` from the cleanup set. Executed `npm test` against the live Atlas-backed server and confirmed all **8/8 tests passed** with `fail 0`.
- **Outcome:** Repeatable, self-cleaning end-to-end API verification with zero extra npm dependencies.

---

## Known Limitations

- **Single-user application (no authentication):** There is no JWT login or multi-user separation yet; all wallets, transactions, and budgets belong to a single workspace.
- **Manual recurring entries:** Transactions can be tagged as `isRecurring: true` and surfaced on the dashboard, but they are not automatically generated each month by a scheduler/cron job.
- **Single-currency display:** Wallet `currency` defaults to `INR` and the frontend formats all values in `₹` (`en-IN`); multi-currency conversion is not implemented.
- **Deleting a wallet does not cascade transactions:** Deleting a wallet removes the wallet document only; existing historical transactions referencing it will gracefully display `—` for the deleted wallet name.
- **Non-replica-set rollback approach:** Balance updates use atomic document-level `$inc` operations with compensating rollback on errors rather than multi-document MongoDB transactions, so compatibility is preserved across both standalone and Atlas clusters.
