# Database Schema Documentation

**Project:** Smart Expense Tracker  
**Database:** MongoDB Atlas  
**ODM:** Mongoose (`^9.13.6`)  
**Source Models Directory:** `backend/src/models/`  
**Submission Context:** Swizosoft Full Stack Web Development Internship

---

## Table of Contents

1. [Overview](#1-overview)
2. [Entity-Relationship Diagram](#2-entity-relationship-diagram)
3. [Collection Summary](#3-collection-summary)
4. [Collection 1: `users`](#4-collection-1-users)
5. [Collection 2: `transactions`](#5-collection-2-transactions)
6. [Collection 3: `categories` (Custom Categories)](#6-collection-3-categories-custom-categories)
7. [Collection 4: `budgets`](#7-collection-4-budgets)
8. [Relationships & Data Isolation](#8-relationships--data-isolation)
9. [Default Categories vs. Custom Categories](#9-default-categories-vs-custom-categories)
10. [Security & Integrity Notes](#10-security--integrity-notes)

---

## 1. Overview

Smart Expense Tracker persists all application data in **four MongoDB collections** managed via Mongoose schemas. None of the models specify a custom `collection` option, so Mongoose uses its standard lowercase pluralized collection names:

- `User` → **`users`**
- `Transaction` → **`transactions`**
- `Category` → **`categories`**
- `Budget` → **`budgets`**

Every schema enables `{ timestamps: true }`, which automatically creates and maintains `createdAt` and `updatedAt` fields, and defines `toJSON` / `toObject` transforms to exclude internal metadata (`__v`, plus `password` on `users`).

---

## 2. Entity-Relationship Diagram

The diagram below illustrates the persistent MongoDB collections and their relationships. Every user-owned document references `users._id` via `userId`.

```mermaid
erDiagram
    USERS ||--o{ TRANSACTIONS : "owns (userId)"
    USERS ||--o{ CATEGORIES : "creates custom (userId)"
    USERS ||--o{ BUDGETS : "sets (userId)"

    USERS {
        ObjectId _id PK
        String name
        String email UK
        String password
        Date createdAt
        Date updatedAt
    }

    TRANSACTIONS {
        ObjectId _id PK
        ObjectId userId FK
        String title
        Number amount
        String type
        String category
        Date date
        String description
        Date createdAt
        Date updatedAt
    }

    CATEGORIES {
        ObjectId _id PK
        ObjectId userId FK
        String name
        String type
        Date createdAt
        Date updatedAt
    }

    BUDGETS {
        ObjectId _id PK
        ObjectId userId FK
        String month
        String scope
        String category
        Number amount
        Date createdAt
        Date updatedAt
    }
```

> **Note on `category` fields:** `transactions.category` and `budgets.category` are stored as **String** values (category names), not `ObjectId` foreign keys referencing `categories._id`. This allows both application-defined default category names and user-created custom category names to be referenced uniformly without extra joins.

---

## 3. Collection Summary

| Model Name | MongoDB Collection | Source File | Primary Purpose |
|---|---|---|---|
| `User` | `users` | `backend/src/models/User.js` | Registered user accounts and hashed credentials |
| `Transaction` | `transactions` | `backend/src/models/Transaction.js` | Income and expense entries per user |
| `Category` | `categories` | `backend/src/models/Category.js` | User-created custom income and expense categories |
| `Budget` | `budgets` | `backend/src/models/Budget.js` | Monthly overall and category-wise spending limits |

---

## 4. Collection 1: `users`

- **Model:** `User` (`backend/src/models/User.js`)
- **Collection Name:** `users`
- **Schema Options:** `timestamps: true`, `toJSON` and `toObject` transforms delete `password` and `__v`

### Fields

| Field Name | MongoDB Type | Required | Default | Validation & Constraints |
|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | Auto-generated | MongoDB primary key |
| `name` | `String` | Yes | — | `trim: true`; `minlength: 2`; `maxlength: 100`; custom error messages |
| `email` | `String` | Yes | — | `unique: true`; `trim: true`; `lowercase: true`; `match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/` |
| `password` | `String` | Yes | — | `minlength: 6`; `select: false` (excluded from default queries); hashed with `bcryptjs` (`genSalt(10)`) before save |
| `createdAt` | `Date` | Auto | Auto (`timestamps`) | Set when document is created |
| `updatedAt` | `Date` | Auto | Auto (`timestamps`) | Updated automatically on save/update |
| `__v` | `Number` | Auto | `0` | Mongoose internal version key; stripped by `toJSON` and `toObject` |

### Relationships & References
- **Parent (1-to-Many):** Referenced by `transactions.userId`, `categories.userId`, and `budgets.userId`.
- Holds no outbound references to other collections.

### Schema Hooks & Instance Methods
- **`pre('save')` async hook:** Checks `this.isModified('password')`; if modified (or new), generates a salt with `bcrypt.genSalt(10)` and replaces `this.password` with `bcrypt.hash(this.password, salt)`. Skips re-hashing when unrelated fields (such as `name`) are updated.
- **`comparePassword(candidatePassword)` method:** Calls `bcrypt.compare(candidatePassword, this.password)` for login verification.

### MongoDB Indexes

| Index Key | Type / Options | Purpose |
|---|---|---|
| `{ _id: 1 }` | Unique (default) | Primary key lookups |
| `{ email: 1 }` | Unique | Prevents duplicate account emails and accelerates login lookup |

---

## 5. Collection 2: `transactions`

- **Model:** `Transaction` (`backend/src/models/Transaction.js`)
- **Collection Name:** `transactions`
- **Exported Constant:** `TRANSACTION_TYPES = ['income', 'expense']`
- **Schema Options:** `timestamps: true`, `toJSON` and `toObject` transforms delete `__v`

### Fields

| Field Name | MongoDB Type | Required | Default | Validation & Constraints |
|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | Auto-generated | MongoDB primary key |
| `userId` | `ObjectId` | Yes | — | `ref: 'User'`; `index: true` |
| `title` | `String` | Yes | — | `trim: true`; `minlength: 2`; `maxlength: 100` |
| `amount` | `Number` | Yes | — | Custom validator: `typeof value === 'number' && Number.isFinite(value) && value > 0` |
| `type` | `String` | Yes | — | `enum: ['income', 'expense']`; `lowercase: true`; `trim: true` |
| `category` | `String` | Yes | — | `trim: true`; `minlength: 1`; `maxlength: 50` |
| `date` | `Date` | Yes | `Date.now` | Transaction date stored in MongoDB `Date` format |
| `description` | `String` | Optional | `''` | `trim: true`; `maxlength: 500` |
| `createdAt` | `Date` | Auto | Auto (`timestamps`) | Set when document is created |
| `updatedAt` | `Date` | Auto | Auto (`timestamps`) | Updated automatically on modification |
| `__v` | `Number` | Auto | `0` | Mongoose internal version key; stripped by `toJSON` and `toObject` |

### Relationships & References
- **`userId` → `users._id` (Many-to-One):** Links every transaction strictly to its owning user.
- **`category`:** Stored as a plain `String` matching either a default category from `DEFAULT_CATEGORIES` or a user's custom category name from `categories`. There is no `ObjectId` foreign key to `categories`.

### MongoDB Indexes

| Index Key | Type / Options | Purpose |
|---|---|---|
| `{ _id: 1 }` | Unique (default) | Primary key lookups |
| `{ userId: 1 }` | Single-field | User-scoped queries (`index: true` on field) |
| `{ userId: 1, date: -1, createdAt: -1 }` | Compound | User transaction listing & date-range queries sorted newest first |
| `{ userId: 1, type: 1, date: -1 }` | Compound | Income/expense filtering, dashboard totals, and monthly report aggregations |
| `{ userId: 1, category: 1, date: -1 }` | Compound | Category filtering and monthly budget expense aggregations |

---

## 6. Collection 3: `categories` (Custom Categories)

- **Model:** `Category` (`backend/src/models/Category.js`)
- **Collection Name:** `categories`
- **Exported Constant:** `DEFAULT_CATEGORIES` (stored in code, **not** in this collection — see [Section 9](#9-default-categories-vs-custom-categories))
- **Schema Options:** `timestamps: true`, `toJSON` and `toObject` transforms delete `__v`

### Fields

| Field Name | MongoDB Type | Required | Default | Validation & Constraints |
|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | Auto-generated | MongoDB primary key |
| `userId` | `ObjectId` | Yes | — | `ref: 'User'` |
| `name` | `String` | Yes | — | `trim: true`; `minlength: 1`; `maxlength: 50` |
| `type` | `String` | Yes | — | `enum: ['income', 'expense']` (reuses `TRANSACTION_TYPES`); `lowercase: true`; `trim: true` |
| `createdAt` | `Date` | Auto | Auto (`timestamps`) | Set when document is created |
| `updatedAt` | `Date` | Auto | Auto (`timestamps`) | Updated automatically on modification |
| `__v` | `Number` | Auto | `0` | Mongoose internal version key; stripped by `toJSON` and `toObject` |

### Relationships & References
- **`userId` → `users._id` (Many-to-One):** Scopes every custom category exclusively to the user who created it.

### MongoDB Indexes

| Index Key | Type / Options | Purpose |
|---|---|---|
| `{ _id: 1 }` | Unique (default) | Primary key lookups |
| `{ userId: 1, name: 1, type: 1 }` | Unique, Collation `{ locale: 'en', strength: 2 }` | Prevents case-insensitive duplicate custom categories for the same user and type (e.g., `"Food"` vs. `"food"`), while allowing different users to share the same category name |

---

## 7. Collection 4: `budgets`

- **Model:** `Budget` (`backend/src/models/Budget.js`)
- **Collection Name:** `budgets`
- **Exported Constant:** `BUDGET_SCOPES = ['overall', 'category']`
- **Schema Options:** `timestamps: true`, `toJSON` and `toObject` transforms delete `__v`

### Fields

| Field Name | MongoDB Type | Required | Default | Validation & Constraints |
|---|---|---|---|---|
| `_id` | `ObjectId` | Auto | Auto-generated | MongoDB primary key |
| `userId` | `ObjectId` | Yes | — | `ref: 'User'` |
| `month` | `String` | Yes | — | `trim: true`; `match: MONTH_REGEX` (`/^\d{4}-(0[1-9]|1[0-2])$/` imported from `backend/src/utils/dateUtils.js`) |
| `scope` | `String` | Yes | — | `enum: ['overall', 'category']`; `lowercase: true`; `trim: true` |
| `category` | `String` or `Null` | Optional *(in schema)* | `null` | `trim: true`; `maxlength: 50`; `null` for `overall` budgets and a category name string for `category` budgets |
| `amount` | `Number` | Yes | — | Custom validator: `typeof value === 'number' && Number.isFinite(value) && value > 0` |
| `createdAt` | `Date` | Auto | Auto (`timestamps`) | Set when document is created |
| `updatedAt` | `Date` | Auto | Auto (`timestamps`) | Updated automatically on modification |
| `__v` | `Number` | Auto | `0` | Mongoose internal version key; stripped by `toJSON` and `toObject` |

> **Schema vs. Controller Rule Note:** Cross-field consistency — disallowing a `category` value on `overall` budgets and requiring a non-empty `category` on `category` budgets — is enforced in `backend/src/controllers/budgetController.js`.

### Relationships & References
- **`userId` → `users._id` (Many-to-One):** Links every monthly budget strictly to its owning user.
- **Logical link to `transactions`:** At query time, `budgetController.js` aggregates `transactions` matching `userId`, `type: 'expense'`, the `month`'s UTC date range, and (for `scope: 'category'`) a case-insensitive match on `category` to compute actual spending, remaining amount, spending percentage, and exceeded warnings. No computed spending fields are stored on `budgets` documents.

### MongoDB Indexes

| Index Key | Type / Options | Purpose |
|---|---|---|
| `{ _id: 1 }` | Unique (default) | Primary key lookups |
| `{ userId: 1, month: 1, scope: 1, category: 1 }` | Unique, Collation `{ locale: 'en', strength: 2 }` | Prevents duplicate overall budgets (`category: null`) and case-insensitive duplicate category budgets for the same user and month |
| `{ userId: 1, month: 1 }` | Compound | Accelerates listing all budgets for a user in a given month |

---

## 8. Relationships & Data Isolation

All three data collections (`transactions`, `categories`, and `budgets`) implement a **1-to-Many ownership relationship** rooted at `users._id` via the required `userId` (`ObjectId`, `ref: 'User'`) field:

- **One `User` → Many `Transactions`:** A user can record unlimited income and expense entries.
- **One `User` → Many Custom `Categories`:** A user can define custom category names without affecting or appearing in any other user's category lists.
- **One `User` → Many `Budgets`:** A user can configure one `overall` budget and multiple distinct `category` budgets per `YYYY-MM` month.

### Authorization Enforcement
1. Protected API routes verify the caller's JWT and attach `req.user`.
2. On **create**, the backend sets `userId: req.user._id` server-side (any client-supplied `userId` is ignored).
3. On **read, update, delete, and aggregation**, queries explicitly include `userId: req.user._id` so users can never view or modify another user's records.

---

## 9. Default Categories vs. Custom Categories

Smart Expense Tracker intentionally separates **built-in default categories** from **user-created custom categories**:

| Aspect | Default Categories (`DEFAULT_CATEGORIES`) | Custom Categories (`Category` documents) |
|---|---|---|
| **Where stored** | Hardcoded constant in `backend/src/models/Category.js` (application code) | Persisted in MongoDB `categories` collection |
| **Scope** | Shared read-only across all users | Private per user (`userId` reference) |
| **Can be deleted via API?** | No (not stored as documents) | Yes (`DELETE /api/categories/:id` for owner only) |
| **Duplicate prevention** | Checked in `categoryController.js` before inserting a custom category | Enforced by both controller check and unique collation index `{ userId: 1, name: 1, type: 1 }` |

### Built-in `DEFAULT_CATEGORIES` (Defined in `backend/src/models/Category.js`)

- **Expense (9):** `Food`, `Transport`, `Housing`, `Utilities`, `Entertainment`, `Healthcare`, `Shopping`, `Education`, `Other`
- **Income (6):** `Salary`, `Freelance`, `Investments`, `Business`, `Gift`, `Other`

When `GET /api/categories` is called, the backend returns `defaults` (from code), `custom` (queried from MongoDB for `req.user._id`), and `categories` (the merged, case-insensitively deduplicated list for each type).

---

## 10. Security & Integrity Notes

- **Password Protection:** Plaintext passwords are never stored. `User.password` is hashed using `bcryptjs` (`genSalt(10)`), excluded from default reads (`select: false`), and stripped by `toJSON` / `toObject`.
- **Internal Field Stripping:** All four schemas remove `__v` during JSON/object serialization.
- **No Computed Duplication:** Totals, balances, spending percentages, and exceeded warnings are computed dynamically via MongoDB aggregations against `transactions` rather than persisted as stale copies on `users` or `budgets`.
- **No Secrets in Documentation:** Database connection strings, credentials, and JWT secrets are stored exclusively in environment variables (`backend/.env`, ignored by Git) and are omitted from all documentation.
