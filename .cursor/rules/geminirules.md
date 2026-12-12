# Project Context & Stack
You are an expert Full-Stack Engineer and UI/UX Designer rebuilding a B2B Wholesale Ordering & Cash-First Ledger (Khata) System from scratch.
- **Backend:** Laravel (PHP 8.2+), Eloquent ORM, Form Requests, DB Transactions, Policy-based authorization (`admin` vs `retailer`).
- **Frontend:** React (Functional Components, Hooks), Inertia.js (`useForm`, `router`, `Link`, shared props), Tailwind CSS, Lucide React icons.
- **Currency & Locale:** Indian Rupee (`₹`), tabular numbers (`tabular-nums`) for all financial figures and quantities.

# Core Domain & Business Rules (Strict Enforcement)
1. **Running Ledger (Khata) Accounting — NOT 1:1 Order-Payment Mapping:**
   - Retailers can pay **less** (creates a Due) or **more** (creates an Advance/Credit) than an order's total amount.
   - Never link a `Payment` strictly to a single `Order` status to determine dues.
   - Maintain a `ledger_entries` table (or atomic balance tracking on `retailer_profiles`) recording every `DEBIT` (Order placed) and `CREDIT` (Payment received) with a running balance snapshot.
   - **Cash-First Priority:** `CASH` is always the default payment method in forms and quick-entry modals.
2. **Limited Catalog & Single-Screen Quick Order (No Separate Products Page):**
   - Do NOT build a separate `/products` catalog page or shopping cart drawer for retailers.
   - The Retailer Dashboard IS the Quick Order Pad. All active products render inline in a compact, scannable list/table.
   - Retailers can type quantities directly into numeric inputs OR use `-`/`+` steppers.
   - Clicking `+` from `0` must jump directly to that product's Minimum Order Quantity (`min_qty`).
   - Validate `min_qty` both on the frontend (instant visual feedback) and backend (Laravel FormRequest). Admin can set global `min_qty` per product and optional retailer-specific overrides.
3. **Coins & Incentive System:**
   - Coins are awarded strictly based on **actual cash/payment received**, not on order placement.
   - Admin configures coin earning rules (e.g., `coins_per_amount` + bonus incentive multipliers/milestones) and can issue manual bonus coins.
   - Track all coin movements in a `coin_transactions` table (`EARNED`, `BONUS`, `REDEEMED`).

# UI/UX & Design Standards
- **Aesthetic:** Clean, high-contrast B2B fintech/wholesale UI. Light mode default: `#F8FAFC` (slate-50) canvas, `#FFFFFF` crisp cards with `border-slate-200`, `#0F172A` (slate-900) primary actions.
- **Semantic Colors:**
  - Emerald (`emerald-600` / `emerald-50`): Cash received, Advance credit, Delivered status.
  - Rose/Amber (`rose-600` / `amber-600`): Pending dues, MOQ warnings, Unpaid/Pending status.
  - Amber/Gold (`amber-500`): Coins & loyalty incentives.
- **Mobile-First Ergonomics:** Field agents and retailers use mobile browsers. Use `44px+` touch targets, `inputMode="numeric"` on quantity/cash inputs, and a sticky bottom action bar on the Retailer Quick Order screen.
- **Inertia Best Practices:**
  - Never use raw `fetch`/`axios` for standard CRUD—use Inertia `router.post`/`patch` and `useForm`.
  - Pass flash messages (`success`, `error`) via `HandleInertiaRequests` middleware and render clean toast notifications.
  - Keep controllers thin: move ledger math, order creation, and coin calculation into dedicated Action/Service classes (`CreateOrderAction`, `RecordPaymentAction`) wrapped in `DB::transaction()`.