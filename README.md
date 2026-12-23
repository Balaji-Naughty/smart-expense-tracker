# Smart Expense Tracker

A full-stack personal finance web application built with **HTML, CSS, Vanilla JavaScript, Node.js, Express.js, and MongoDB Atlas**. It enables users to securely manage income and expenses, organize custom categories, monitor monthly budgets with real-time spending alerts, visualize financial trends with interactive Chart.js charts, and export monthly reports as CSV files — formatted in **Indian Rupees (₹, `en-IN`)**.

---

## Table of Contents

1. [Project Introduction](#1-project-introduction)
2. [Problem Statement](#2-problem-statement)
3. [Project Objectives](#3-project-objectives)
4. [Features & Modules](#4-features--modules)
5. [Technology Stack](#5-technology-stack)
6. [System Architecture](#6-system-architecture)
7. [Backend Folder Structure](#7-backend-folder-structure)
8. [Frontend Folder Structure](#8-frontend-folder-structure)
9. [Database Schema](#9-database-schema)
10. [MongoDB Atlas Configuration](#10-mongodb-atlas-configuration)
11. [Installation & Execution Steps](#11-installation--execution-steps)
12. [API Endpoint Documentation](#12-api-endpoint-documentation)
13. [Authentication & Security Features](#13-authentication--security-features)
14. [Testing Results](#14-testing-results)
15. [Screenshots](#15-screenshots)
16. [Future Enhancements](#16-future-enhancements)
17. [Author & Project Information](#17-author--project-information)

---

## 1. Project Introduction

Managing personal finances effectively requires clear visibility into where money comes from, where it goes, and how actual spending compares against planned limits. **Smart Expense Tracker** is a complete full-stack web application designed with a clean separation between a RESTful Node.js/Express backend and a responsive, framework-free HTML/CSS/JavaScript frontend. All data is persisted per user in MongoDB Atlas with strict authentication and authorization boundaries.

---

## 2. Problem Statement

Individuals and students often rely on fragmented notes, mental math, or manual spreadsheets to track daily income and expenses. These manual approaches lead to:

- Difficulty categorizing spending and identifying the highest-cost areas.
- No automated comparison between actual expenses and monthly budget limits.
- Risk of formula errors, lost files, or poor accessibility across mobile and desktop devices.
- Lack of secure, multi-user storage where each person's financial records remain private.

Smart Expense Tracker addresses these issues through a centralized, authenticated web application with real-time aggregation, visual dashboards, budget alerts, and spreadsheet-safe CSV exports.

---

## 3. Project Objectives

- Build a **secure multi-user authentication system** with salted password hashing and JWT-based session control.
- Provide full **CRUD management** for income and expense transactions with category tagging, search, date-range filtering, and server-side pagination.
- Allow users to manage **custom income and expense categories** alongside built-in defaults.
- Compute real-time **financial summaries** (total income, total expenses, available balance, top spending category, and recent transactions) using MongoDB aggregation pipelines.
- Support **overall and category-wise monthly budgets** with progress bars, remaining amounts, and exceeded-budget warnings.
- Visualize financial patterns using **interactive Chart.js charts**.
- Generate **monthly and custom date-range reports** with authenticated **CSV downloads** suitable for Excel and Google Sheets.
- Deliver a **modern, responsive, accessible interface** using pure HTML, CSS, and vanilla JavaScript.

---

## 4. Features & Modules

| Module | Key Capabilities |
|---|---|
| **Authentication** | User registration and login, client + server validation, bcrypt password hashing, JWT issuance/verification, protected routes, password visibility toggle, logout, session expiration redirect (`401` handling). |
| **Dashboard** | KPI cards (Total Income, Total Expenses, Available Balance, Transaction Count), Selected Month Overview with month selector, Highest Spending Category highlight, interactive Chart.js doughnut & grouped bar charts, latest 5 transactions table. |
| **Transactions** | Add, edit, and delete income/expense entries via accessible modal dialogs, delete confirmation modal, debounced search (`title`, `description`, `category`), filtering by type, category, and date range, server-side pagination (`page`, `limit`), responsive table/mobile card view. |
| **Categories** | Built-in default income and expense categories (read-only), create and delete user-defined custom categories with duplicate prevention (`409 Conflict`). |
| **Monthly Budgets** | Separate Overall Monthly Budget and Category-wise Budgets, month selector, actual spending aggregation from real transactions, remaining amount, spending percentage, visual progress bars (`On Track`, `Near Limit`, `Exceeded`), banner and inline exceeded-budget warnings, smart `PATCH` (amount-only) / `PUT` (full) updates. |
| **Reports & CSV Export** | Filter by month (`YYYY-MM`), start/end date range (including multi-month ranges when Month is cleared), type, and category; summary metrics including income/expense counts and savings rate; interactive Chart.js doughnut chart + breakdown table; included transactions table; authenticated Blob CSV export (`Date,Title,Type,Category,Amount,Description`). |
| **Shared UI & Localization** | Reusable responsive sidebar & topbar (`nav.js`) with mobile drawer, consistent fintech teal/emerald design system, and Indian Rupee (`₹`, `en-IN`) formatting across all pages and chart tooltips. |

---

## 5. Technology Stack

### Frontend
- **HTML5** — Semantic, accessible multi-page structure
- **CSS3** — Custom properties (design tokens), Flexbox, CSS Grid, responsive media queries
- **Vanilla JavaScript (ES6+)** — Modular global-namespace scripts (`AppConfig`, `AppUtils`, `AppApi`, `AppAuth`, `AppNav`, `AppCharts`) with no frontend frameworks
- **Chart.js `4.4.7`** — Interactive doughnut and bar charts (loaded via jsDelivr CDN with graceful offline fallback)

### Backend
- **Node.js** (CommonJS)
- **Express.js `^5.3.0`** — REST API routing and middleware
- **MongoDB & Mongoose `^9.13.6`** — Persistent document storage, schemas, indexes, and `$facet` aggregation pipelines
- **bcryptjs `^3.0.3`** — Secure password hashing
- **jsonwebtoken `^9.0.3`** — JWT token signing and verification
- **dotenv `^18.0.10`** — Environment variable configuration
- **cors `^2.8.6`** — Cross-origin resource sharing
- **nodemon `^3.1.14`** *(devDependency)* — Automatic server restart during development

### Database
- **MongoDB Atlas** (Cloud-hosted MongoDB via `mongodb+srv://`)

---

## 6. System Architecture

The project follows a decoupled **Client–Server (REST API)** architecture with a layered MVC-style backend:

```mermaid
flowchart LR
    U["Browser (HTML / CSS / Vanilla JS)"] -->|"HTTPS / JSON + Bearer JWT"| E["Express.js REST API (backend/src/app.js)"]
    E --> M["Auth Middleware (JWT Verification)"]
    M --> C["Controllers (Business Logic & Aggregation)"]
    C --> D["Mongoose Models (User, Category, Transaction, Budget)"]
    D -->|"TLS (mongodb+srv)"| DB[("MongoDB Atlas")]
    C --> CSV["CSV Exporter (RFC 4180 + Formula Protection)"]
    CSV -->|"text/csv Blob Download"| U
```

### Layer Responsibilities
- **Frontend (`frontend/`)**: Handles UI rendering, client-side validation, session token storage (`localStorage` / `sessionStorage`), API communication via `AppApi`, chart rendering via `AppCharts`, and XSS-safe DOM updates.
- **Routes (`backend/src/routes/`)**: Maps HTTP endpoints to middleware and controller actions.
- **Middleware (`backend/src/middleware/`)**: Protects private routes by validating the `Authorization: Bearer <token>` header and loading `req.user`.
- **Controllers (`backend/src/controllers/`)**: Enforces input validation, strict user-level data isolation, MongoDB aggregations, budget math, and CSV streaming.
- **Models (`backend/src/models/`)**: Defines Mongoose schemas, validation rules, password-hashing hooks, `toJSON` transforms, and compound indexes.
- **Utilities (`backend/src/utils/`)**: Shared helpers for JWT creation/verification (`tokenUtils.js`), UTC date parsing and month bounds (`dateUtils.js`), and safe CSV generation (`csvExporter.js`).

---

## 7. Backend Folder Structure

```text
backend/
├── .env.example                 # Template environment variable keys (no real secrets)
├── package.json                 # Dependencies and npm scripts (start, dev)
├── package-lock.json            # Locked dependency tree
└── src/
    ├── app.js                   # Express configuration, CORS, JSON parsing, route mounting, 404 & error handlers
    ├── server.js                # Entry point: loads .env, connects MongoDB, starts HTTP server, graceful shutdown
    ├── config/
    │   └── db.js                # Mongoose connection helper, readyState status reporter, URI redaction sanitizer
    ├── controllers/
    │   ├── authController.js        # Register and login handlers
    │   ├── categoryController.js    # Default + custom category listing, creation, deletion
    │   ├── transactionController.js # Transaction CRUD, search, filtering, and pagination
    │   ├── dashboardController.js   # $facet aggregation for dashboard summary
    │   ├── budgetController.js      # Overall/category budget CRUD & actual-vs-budget calculations
    │   └── reportController.js      # Monthly/range report aggregation & CSV export handler
    ├── middleware/
    │   └── authMiddleware.js    # JWT Bearer authentication guard (protect)
    ├── models/
    │   ├── User.js              # User schema with unique email, bcrypt pre-save hook, comparePassword()
    │   ├── Category.js          # DEFAULT_CATEGORIES + custom Category schema (unique collation index)
    │   ├── Transaction.js       # Transaction schema (userId ref, amount, type, category, date, description + indexes)
    │   └── Budget.js            # Budget schema (overall/category scopes + unique compound collation index)
    ├── routes/
    │   ├── authRoutes.js        # /api/auth
    │   ├── categoryRoutes.js    # /api/categories (protected)
    │   ├── transactionRoutes.js # /api/transactions (protected)
    │   ├── dashboardRoutes.js   # /api/dashboard (protected)
    │   ├── budgetRoutes.js      # /api/budgets (protected)
    │   └── reportRoutes.js      # /api/reports (protected)
    └── utils/
        ├── csvExporter.js       # RFC 4180 CSV serializer, formula-injection guard, robust date formatter
        ├── dateUtils.js         # YYYY-MM-DD & YYYY-MM UTC parsing, calendar validation, regex escaper
        └── tokenUtils.js        # JWT generateToken() & verifyToken() helpers
```

---

## 8. Frontend Folder Structure

```text
frontend/
├── index.html                   # Entry page (redirects to dashboard if signed in, otherwise login)
├── assets/
│   ├── icons/                   # Reserved for static icons/favicons
│   └── images/                  # Reserved for static images/illustrations
├── css/
│   ├── styles.css               # Design tokens, base reset, and reusable app-shell (sidebar & topbar) styles
│   ├── components.css           # Shared buttons, spinners, inputs, alerts, cards, and badges
│   ├── auth.css                 # Split-panel responsive login/register styling
│   ├── dashboard.css            # KPI grid, month overview strip, top category card, charts, recent table
│   ├── transactions.css         # Filter bar, summary cards, table/mobile card layout, scrollable modals
│   ├── budgets.css              # Budget KPIs, overall & category cards, progress bars, warning notes, modals
│   └── reports.css              # Period banner, filter grid, summary KPIs, breakdown & transactions tables
├── js/
│   ├── config.js                # API base URL, storage key, endpoint constants, page names
│   ├── utils.js                 # INR (en-IN) currency formatter, date formatter, XSS escaper, alerts, form helpers
│   ├── api.js                   # Reusable fetch wrapper (Bearer token, 401 redirect, CSV Blob download)
│   ├── auth.js                  # Session storage management, JWT expiry check, route guards, login/register logic
│   ├── nav.js                   # Shared sidebar (with ₹ Budgets icon) & topbar renderer, mobile drawer, logout
│   ├── charts.js                # Chart.js doughnut and income-vs-expense bar chart helpers
│   ├── dashboard.js             # Dashboard data loader & renderer
│   ├── transactions.js          # Transaction CRUD, search/filter, pagination, custom category manager
│   ├── budgets.js               # Overall/category budget CRUD, progress bars, INR warning formatter
│   └── reports.js               # Report filters, category breakdown, Chart.js doughnut, CSV export handler
└── pages/
    ├── login.html               # Sign-in page
    ├── register.html            # Registration page
    ├── dashboard.html           # Financial overview & interactive charts
    ├── transactions.html        # Transactions CRUD, search/filter & category manager
    ├── budgets.html             # Monthly overall & category budget tracking
    └── reports.html             # Monthly/date-range reports & CSV export
```

---

## 9. Database Schema

The application uses four MongoDB collections managed by Mongoose schemas under `backend/src/models/`:

| Collection | Model | Purpose |
|---|---|---|
| `users` | `User` | Registered user accounts with bcrypt-hashed passwords |
| `transactions` | `Transaction` | User-scoped income and expense entries |
| `categories` | `Category` | User-created custom categories (built-in defaults live in code) |
| `budgets` | `Budget` | Monthly overall and category-wise spending limits |

All user-owned records reference `users._id` via `userId`. For complete field-by-field tables, validation rules, indexes, the Mermaid ER diagram, and the distinction between default and custom categories, see **[Database Schema Documentation](docs/database-schema.md)**.

---

## 10. MongoDB Atlas Configuration

1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Under **Database Access**, create a database user with **Read and write to any database** permissions and note the username and password.
3. Under **Network Access**, allow your current IP address (or configure appropriate access rules for your environment).
4. Click **Connect → Drivers → Node.js** and copy the SRV connection string template.
5. Create `backend/.env` by copying [backend/.env.example](file:///c:/Users/acer/Documents/smart-expense-tracker%20new/backend/.env.example) and fill in your values locally (do **not** commit `backend/.env`):

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<url_encoded_password>@<cluster-host>/smart_expense_tracker?retryWrites=true&w=majority
JWT_SECRET=<generate-a-long-random-hex-secret>
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5500
```

### Important Notes
- Replace `<url_encoded_password>` without angle brackets (`< >`). If your password contains special characters such as `@`, URL-encode them (e.g., `@` → `%40`).
- Generate a strong `JWT_SECRET` locally using Node.js:
  ```powershell
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```
- Verify [`.gitignore`](file:///c:/Users/acer/Documents/smart-expense-tracker%20new/.gitignore) ignores `backend/.env` before committing to Git.

---

## 11. Installation & Execution Steps

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- A running **MongoDB Atlas** cluster (or local MongoDB instance)
- A modern web browser
- A local static file server (e.g., VS Code **Live Server** extension or `npx serve`)

### 1. Start the Backend API

```powershell
cd backend
npm install
npm run dev
```

For production mode without `nodemon`:

```powershell
npm start
```

Verify the server and database connection by visiting:
- `http://localhost:5000/api/health` → expects HTTP `200 OK` with `"status": "ok"` and `"database": { "connected": true, "status": "connected", "name": "smart_expense_tracker" }`.

### 2. Serve the Frontend

Open a second terminal and serve the `frontend/` folder over HTTP:

```powershell
cd frontend
npx --yes serve -l 5500 .
```

*(Alternatively, right-click `frontend/index.html` in VS Code and select **Open with Live Server**.)*

### 3. Use the Application

1. Visit `http://localhost:5500` (redirects automatically to `pages/login.html`).
2. Register a new account via **Create one**.
3. Explore **Dashboard**, **Transactions** (and **Manage Categories**), **Budgets**, and **Reports → Export CSV**.

---

## 12. API Endpoint Documentation

**Base URL:** `http://localhost:5000/api`  
**Protected Routes:** Require header `Authorization: Bearer <jwt_token>`.  
**Response Envelope:** JSON responses use `{ "status": "success", ... }` on success and `{ "status": "error", "message": "..." }` on errors.

### Health
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Reports API status, uptime, environment, and MongoDB connection state (`200` when connected, `503` when degraded). |

### Authentication (`/api/auth`)
| Method | Endpoint | Auth | Body | Description |
|---|---|---|---|---|
| `POST` | `/auth/register` | Public | `{ name, email, password }` | Registers a new user (`201`), hashes password with bcrypt, returns `{ token, user }`. Returns `409` on duplicate email. |
| `POST` | `/auth/login` | Public | `{ email, password }` | Authenticates user (`200`), returns `{ token, user }`. Returns generic `401` for invalid credentials. |

### Categories (`/api/categories`)
| Method | Endpoint | Auth | Query / Body | Description |
|---|---|---|---|---|
| `GET` | `/categories` | Bearer | Optional `?type=income\|expense` | Returns built-in defaults, user custom categories, and a merged deduplicated list. |
| `POST` | `/categories` | Bearer | `{ name, type }` | Creates a user-scoped custom category (`201`). Rejects duplicates against defaults or existing custom categories (`409`). |
| `DELETE` | `/categories/:id` | Bearer | — | Deletes a custom category owned by the authenticated user (`404` otherwise). |

### Transactions (`/api/transactions`)
| Method | Endpoint | Auth | Query / Body | Description |
|---|---|---|---|---|
| `POST` | `/transactions` | Bearer | `{ title, amount, type, category, date?, description? }` | Creates a transaction scoped to `req.user._id` (`201`). |
| `GET` | `/transactions` | Bearer | `?search=&category=&type=&startDate=&endDate=&page=1&limit=50` | Lists user transactions sorted newest first with search, filtering, and pagination metadata (`count`, `total`, `page`, `totalPages`). |
| `GET` | `/transactions/:id` | Bearer | — | Fetches a single transaction belonging to the authenticated user (`404` otherwise). |
| `PUT` | `/transactions/:id` | Bearer | Editable fields subset | Updates allowed fields (`title`, `amount`, `type`, `category`, `date`, `description`) with full validation. |
| `PATCH` | `/transactions/:id` | Bearer | Editable fields subset | Partially updates an owned transaction. |
| `DELETE` | `/transactions/:id` | Bearer | — | Deletes an owned transaction (`200`, `404` otherwise). |

### Dashboard (`/api/dashboard`)
| Method | Endpoint | Auth | Query | Description |
|---|---|---|---|---|
| `GET` | `/dashboard/summary` | Bearer | Optional `?month=YYYY-MM` | Runs a `$facet` aggregation returning all-time `totalIncome`, `totalExpenses`, `availableBalance`, `transactionCount`, selected-month `currentMonth` totals, sorted `expensesByCategory` (with `count` & `percentage`), and `recentTransactions` (latest 5). |

### Monthly Budgets (`/api/budgets`)
| Method | Endpoint | Auth | Query / Body | Description |
|---|---|---|---|---|
| `POST` | `/budgets` | Bearer | `{ month, scope?, category?, amount }` | Creates an overall (`scope: "overall"`) or category-wise (`scope: "category"`) budget (`201`). Rejects duplicates (`409`). |
| `GET` | `/budgets` | Bearer | Optional `?month=YYYY-MM` | Returns enriched budgets (`spent`, `remaining`, `spendingPercentage`, `isExceeded`, `exceededAmount`, `warning`), `summary`, and `warnings`. |
| `GET` | `/budgets/:id` | Bearer | — | Fetches a single enriched budget owned by the user (`404` otherwise). |
| `PUT` | `/budgets/:id` | Bearer | `{ month?, scope?, category?, amount? }` | Updates budget limit, month, scope, or category with collision check (`409`). |
| `PATCH` | `/budgets/:id` | Bearer | `{ month?, scope?, category?, amount? }` | Partially updates an owned budget (used by frontend for amount-only edits). |
| `DELETE` | `/budgets/:id` | Bearer | — | Deletes an owned budget (`200`, `404` otherwise). |

### Monthly Reports & CSV Export (`/api/reports`)
| Method | Endpoint | Auth | Query | Description |
|---|---|---|---|---|
| `GET` | `/reports/monthly` | Bearer | `?month=YYYY-MM&startDate=&endDate=&type=&category=` | Returns `period`, `summary` (`totalIncome`, `totalExpenses`, `availableBalance`, `transactionCount`, `incomeCount`, `expenseCount`, `savingsRate`), `expensesByCategory`, and included `transactions`. |
| `GET` | `/reports/export/csv` | Bearer | Same as `/reports/monthly` | Downloads a UTF-8 CSV (`text/csv`) with columns `Date,Title,Type,Category,Amount,Description` ordered chronologically. Returns a header-only CSV when no rows match. |

---

## 13. Authentication & Security Features

- **Salted Password Hashing:** `User.js` hashes passwords with `bcryptjs` (`genSalt(10)`) inside an async Mongoose `pre('save')` hook only when `password` is created or modified (preventing accidental double-hashing).
- **No Password Leakage:** `password` is marked `select: false` in the schema and stripped inside `toJSON` / `toObject` transforms as defense-in-depth.
- **Generic Login Errors:** Unknown emails and incorrect passwords both return HTTP `401` with the identical message `"Invalid email or password"` to avoid account enumeration.
- **JWT Verification:** Tokens are signed with `process.env.JWT_SECRET` (no hardcoded fallback secret), carry only `{ userId }` plus `iat`/`exp`, and expire according to `JWT_EXPIRES_IN` (`7d` default). `authMiddleware.js` rejects missing, malformed, tampered, expired, or deleted-user tokens with `401`.
- **Strict User Isolation (IDOR / BOLA Protection):** All protected queries, updates, deletes, and aggregations scope by `userId: req.user._id`. Client-supplied `userId` fields in request bodies are ignored. Accessing another user's resource returns `404`.
- **Database Integrity & Indexing:** Compound unique collation indexes prevent duplicate categories and budgets (case-insensitive) per user; compound query indexes optimize transaction listing, filtering, dashboard, and report queries.
- **Credential Redaction:** `db.js` sanitizes any `mongodb://` or `mongodb+srv://` URI before logging database errors, and `.gitignore` excludes `backend/.env`.
- **XSS Protection:** Frontend controllers render all user-provided values using safe DOM APIs (`textContent` / `createElement`) and `AppUtils.escapeHtml()`.
- **Safe CSV Export:** `csvExporter.js` applies RFC 4180 escaping (commas, quotes, newlines) and prefixes formula-trigger characters (`=`, `+`, `-`, `@`, `\t`, `\r`) with `'` to prevent spreadsheet formula injection.
- **Regex Escaping:** Search and category filters escape user input via `escapeRegex()` prior to constructing MongoDB `$regex` queries.

---

## 14. Testing Results

The table below distinguishes **executed automated checks** from **prepared live Atlas integration scripts**.

### Backend Verification
| Module | Verification Performed | Result |
|---|---|---|
| **Setup & Health** | `GET /api/health`, `dotenv` loading, and sanitized DB error handling | **Passed** (`200 OK` connected to Atlas; `503 degraded` when disconnected) |
| **User Authentication** | Deep audit covering unique email index, bcrypt hashing & re-hash guard, validation, duplicate `409`, generic `401`, JWT claims/TTL/tampering, and `protect` middleware over HTTP (missing/Basic/empty/tampered/expired/deleted-user tokens) | **24 / 24 passed** *(live MongoDB Atlas; test user cleaned up)* |
| **Categories & Transactions** | Indexes, `401` guards, default/custom category CRUD & duplicates, transaction validation, CRUD, spoofed `userId` defense, search/filter/date-range, escaped regex search, and cross-user isolation | **36 / 36 passed** *(live MongoDB Atlas; test records cleaned up)* |
| **Dashboard Summary** | Empty state, invalid `?month` `400`, all-time vs. selected-month totals, rounding accuracy, category grouping, latest 5 cap/ordering, cross-user isolation, and regression checks | **12 / 12 passed** *(live MongoDB Atlas; test records cleaned up)* |
| **Monthly Budgets** | `node --check` syntax checks & `require('./backend/src/app')` module load check | **Passed** *(live Atlas suite `test_budgets.js` prepared for local execution)* |
| **Monthly Reports & CSV Export** | Offline unit suite covering CSV headers, CRLF empty CSV, escaping, formula-injection guard, `formatCsvDate()` (`Date`, ISO, `YYYY-MM-DD`, timestamps, Extended JSON, invalid/`"Date"`/`true`/`{}`/`[]`), `A1=Date` & `A2–A4=YYYY-MM-DD`, date/month filter logic, and HTTP `401` auth-guard check | **17 / 17 passed** *(live Atlas suite `test_reports_integration.js` prepared for local execution)* |

### Frontend Verification
| Check | Scope | Result |
|---|---|---|
| **JavaScript Syntax (`node --check`)** | All 10 files (`config.js`, `utils.js`, `api.js`, `auth.js`, `nav.js`, `charts.js`, `dashboard.js`, `transactions.js`, `budgets.js`, `reports.js`) | **10 / 10 passed** |
| **Asset & Navigation Path Integrity** | All local CSS, JS, and `<a href>` references across all 7 HTML pages | **67 / 67 valid** (0 broken links) |
| **DOM ID Consistency & Duplicate Audit** | `dashboard.html`, `transactions.html` (82 unique / 75 JS refs), `budgets.html` (55 unique / 48 JS refs), `reports.html` (39 unique / 34 JS refs) | **All matched, 0 duplicates** |
| **XSS Static Check & Auth Guards** | `transactions.js`, `budgets.js`, `reports.js` checked for unsafe DOM sinks and `AppAuth.requireAuth()` enforcement | **Passed** |
| **CSV Download Logic (VM test)** | Verified `AppApi.downloadFile()` attaches Bearer token, passes filter query params, reads `Content-Disposition` filename with fallback, downloads `Blob`, and revokes object URL | **Passed** |
| **INR Currency Formatting (VM test)** | Verified `AppUtils.formatCurrency()` with `en-IN` / `INR`: `500` → `₹500.00`, `10000` → `₹10,000.00`, `150000` → `₹1,50,000.00` | **Passed** |

*(Interactive end-to-end browser flows are verified manually while running the backend and frontend locally.)*

---

## 15. Screenshots

Replace the placeholders below with actual captures from your running application before final submission (save images inside `frontend/assets/images/` or a `docs/screenshots/` folder):

| Screen | Preview Placeholder |
|---|---|
| **Login Page** | `![Login Page](docs/screenshots/login.png)` |
| **Registration Page** | `![Registration Page](docs/screenshots/register.png)` |
| **Dashboard & Interactive Charts** | `![Dashboard](docs/screenshots/dashboard.png)` |
| **Transactions & Category Manager** | `![Transactions](docs/screenshots/transactions.png)` |
| **Monthly Budgets & Warnings** | `![Monthly Budgets](docs/screenshots/budgets.png)` |
| **Monthly Reports & CSV Export** | `![Reports](docs/screenshots/reports.png)` |
| **Mobile Responsive Layout** | `![Mobile View](docs/screenshots/mobile.png)` |

---

## 16. Future Enhancements

*(Planned ideas — not currently implemented.)*

- Expose `Content-Disposition` in backend CORS headers (`exposedHeaders`) so cross-origin browsers always read the exact server-generated CSV filename.
- Add `GET /api/auth/me` and a user profile / password-change screen.
- Add recurring transactions and automated bill reminders.
- Add multi-month trend line charts (e.g., 6-month / 12-month spending history).
- Add PDF report generation alongside CSV export.
- Add email verification and password reset flows.
- Deploy the backend and frontend to cloud hosting with production HTTPS and strict `CLIENT_ORIGIN` rules.

---

## 17. Author & Project Information

| Field | Details |
|---|---|
| **Project Title** | Smart Expense Tracker |
| **Project Type** | Full-Stack Web Development (Final-Year IT Project) |
| **Author** | *[Your Full Name]* |
| **Roll No. / Student ID** | *[Your ID]* |
| **Department / Institution** | *[Department of Information Technology, College/University Name]* |
| **Guide / Supervisor** | *[Faculty Guide Name]* |
| **Academic Year** | *[2026–2027]* |
| **License** | ISC |
