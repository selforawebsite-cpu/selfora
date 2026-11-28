# SELFORA delivery checklist

## Implemented

- [x] Confirm the workspace and rebuild the supplied desktop composition in responsive HTML and React with separate assets.
- [x] Install the Next.js, React, TypeScript, Tailwind, Framer Motion, Lucide and Zustand stack.
- [x] Build storefront, catalog, services, journal, support, policy, cart, checkout, tracking and account routes.
- [x] Implement local persistence, Auth.js credentials, password reset, saved addresses, server pricing, inventory decrement, coupons and cash on delivery.
- [x] Implement booking, duplicate-slot protection, cancellation, confirmations and account history.
- [x] Implement admin access, product and inventory edits, order and appointment status, customer directory, review moderation, sales overview and storefront content settings.
- [x] Add metadata, sitemap, structured data and a custom 404 page.
- [x] Add PostgreSQL schema, migrations, catalog seed, Docker Compose and deployment setup.
- [x] Apply migrations to disposable PostgreSQL and verify catalog, administrator bootstrap and duplicate-slot enforcement.
- [x] Implement Razorpay test checkout and server-side verification, SMTP notification hooks and protected Cloudinary uploads.

## Verification

- [x] ESLint, TypeScript, three unit tests and the Next.js production build.
- [x] Five Playwright tests covering search, wishlist, guest checkout, tracking, booking, cancellation, admin permissions and edits, public routes and SEO endpoints.
- [x] Check horizontal overflow at 1920, 1536, 1440, 1366, 1024, 768, 390 and 360 pixels.
- [x] Inspect and save desktop, tablet and mobile screenshots in screenshots/.

## Open

- [ ] Exercise Razorpay, SMTP and Cloudinary end to end with service credentials.
- [ ] Add live-payment reconciliation, refunds and an inventory reservation and expiry workflow.
- [ ] Extend the data model for independent product variants and their inventory, normalized cart and wishlist records, and relational order line items. The current app uses one size per product, local browser cart and wishlist, and order snapshots.
- [ ] Replace demo copy, draft policies and mockup imagery with approved business assets and operational details. Configure the official social profile and delivery coverage. The demo uses PIN format validation and flat shipping rules.
- [ ] Add online appointment payment and independently staffed calendars. Demo bookings use payment at the studio and one reserved appointment per location and time.
- [ ] Complete production security, accessibility and load testing.
