# BazaarKart — Multi-Vendor E-Commerce Marketplace (INR ₹)

BazaarKart is a full-stack multi-seller marketplace built with React, Vite, Tailwind CSS, Express.js, TypeScript, Mongoose schemas, JWT + bcrypt authentication, server-side Razorpay signature verification, and Gemini AI shopping assistance.

## Key Features
- **Indian Rupee (INR ₹) Pricing**: Formatted via `Intl.NumberFormat('en-IN')`, free delivery threshold at ₹499 (₹40 standard delivery below ₹499), and Indian 6-digit PIN code validation.
- **4 User Roles & Dedicated Portals**:
  - **Customer**: Browse catalog, AI natural-language search, multi-facet filters, product reviews, wishlist, cart with coupons (`SAVE10`, `WELCOME250`), multi-address checkout, Razorpay (Demo Sandbox + live key support) / COD, 7-stage order tracking, cancellations, returns, and support tickets.
  - **Seller (`/seller`)**: Store analytics (Gross sales, commission deduction, net earnings in INR), add/edit/delete products, image uploads, inventory stock management, and order fulfillment status progression.
  - **Admin (`/admin`)**: GMV & commission analytics, seller approvals, customer account controls, order & delivery partner assignment, refund processing, category & coupon management, and support ticket resolution.
  - **Delivery Partner (`/delivery`)**: Assigned pickups, COD cash-collection visibility, and last-mile delivery status updates (`Mark Picked Up`, `Out for Delivery`, `Confirm Delivered`).

## Demo Accounts (Testing)
All pre-seeded demo accounts are clearly marked in the Sign In modal (`Demo Accounts (Testing)`) with password `Demo@123`:
- **Customer**: `customer@bazaarkart.in`
- **Seller**: `seller@bazaarkart.in`
- **Admin**: `admin@bazaarkart.in`
- **Delivery Partner**: `delivery@bazaarkart.in`

## Local Setup
1. Install dependencies: `npm install`
2. Configure environment variables based on `.env.example` (`GEMINI_API_KEY`, optional `MONGODB_URI`, optional `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`).
3. Start the full-stack server on port `3000`: `npm run dev`
4. Build for production: `npm run build`
