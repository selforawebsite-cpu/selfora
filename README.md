# SELFORA

A Next.js storefront and appointment booking demo with a protected administration area.

## Run locally

Use Node.js 22 and npm. From this directory run:

```sh
npm ci
npx prisma generate
npm run dev
```

If Node.js is not on your Windows PATH and this checkout contains the provisioned runtime, run the following in PowerShell before the commands above:

~~~powershell
$selforaNode = (Get-ChildItem .runtime -Directory -Filter 'node-v*' | Select-Object -First 1).FullName
$env:Path = "$selforaNode;$env:Path"
~~~

Open http://localhost:3000. By default the demo writes to the ignored `.data/store.json` file. Run one application process with this storage. Checkout supports cash on delivery with the `RADIANCE10` coupon. Bookings use Indian Standard Time and payment at the demo studio. Guest checkout and booking are available. Register through the storefront to see order history, appointment history and saved addresses.

To test admin access in file-backed mode, stop the app, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your shell and run `node scripts/demo-admin.mjs`. Restart, sign in with those credentials and visit `/admin`. Use an email that has not been registered as a customer.

## PostgreSQL setup

Copy `.env.example` to `.env`. Set `POSTGRES_PASSWORD` and configure `DATABASE_URL`, for example `postgresql://selfora:YOUR_URL_ENCODED_PASSWORD@localhost:5432/selfora?schema=public`. Start PostgreSQL with `docker compose up -d`, apply the migration with `npx prisma migrate deploy`, then seed the catalog with `node --env-file=.env prisma/seed.mjs`. Set admin variables before running the seed to create an administrator. Remove bootstrap credentials after use.

## Deploy to a Node.js host

Configure a persistent PostgreSQL database and set environment variables before building. Use `npm ci`, `npx prisma migrate deploy`, `npm run build`, and `npm start`. Set `SELFORA_MODE=production`, `DATABASE_URL`, a high-entropy `NEXTAUTH_SECRET`, and the public HTTPS URL in both `NEXTAUTH_URL` and `NEXT_PUBLIC_SITE_URL`. Set the approved customer contact information as `NEXT_PUBLIC_CONTACT_EMAIL` and `NEXT_PUBLIC_CONTACT_PHONE`. Configure `SMTP_URL` and `SMTP_FROM` for order, booking and password-reset email.

Optional Razorpay testing uses `RAZORPAY_KEY_ID` beginning with `rzp_test_` and `RAZORPAY_KEY_SECRET`. Enable auto capture in the Razorpay test dashboard. The server verifies signatures and verifies the captured amount, order and currency via Razorpay. Before accepting live payments, implement webhook reconciliation, expiry and refunds for payments where inventory changes or the browser does not return. Product records accept HTTPS Cloudinary delivery URLs. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to enable product image uploads in admin.

The homepage visuals use individual crops from the supplied mockup. The skincare journal includes an AI-generated editorial photograph. Demo product descriptions, policies, contact details and promotional claims require business approval before use.

## Verify

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npx playwright test
```

Playwright uses a disposable subdirectory inside the ignored demo data directory. Configure SMTP and Razorpay test credentials separately to exercise those integrations. See [TASKS.md](TASKS.md) for implementation scope and verification status.
