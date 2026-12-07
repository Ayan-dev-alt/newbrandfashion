# New Brand Fashion

A React + Vite e-commerce starter built around the supplied black-and-gold fashion storefront design.

## Run locally
1. Install Node.js (LTS).
2. Extract this ZIP and open the `new-brand-fashion` folder in VS Code.
3. Open Terminal in that folder and run:
   ```bash
   npm install
   ```
4. Configure the Firebase web app values in `.env` (the local project settings are already filled in for this workspace).
5. Run:
   ```bash
   npm run dev
   ```
6. Open the localhost URL shown in the terminal.

## Firebase setup
The app uses Firebase Authentication (email/password and Google), Cloud Firestore for the live product catalog and orders, and Cloudinary for admin-uploaded product images. Customers must sign in before placing an order.

1. In Firebase Console, confirm that the web app matches the values in `.env`.
2. Enable the Email/Password, Google, and Anonymous Authentication providers. Anonymous Auth is used only for visitor analytics and keeps browsing activity separate from customer account details.
3. To use both methods for one admin account, create the email/password account first. If Google reports that the email already exists, sign in with the existing password when prompted; the app links Google to that account.
4. Create the Cloud Firestore database.
5. In Cloudinary, create an unsigned upload preset and set `VITE_CLOUDINARY_CLOUD_NAME` and `VITE_CLOUDINARY_UPLOAD_PRESET` in `.env`. Never put the Cloudinary API secret in a `VITE_` variable or browser code.
6. Deploy the included Firestore rules:
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules --project YOUR_FIREBASE_PROJECT_ID
   ```
7. Configure the Firebase CLI for the project (for example, run `npx firebase-tools use --add`), then deploy the optional scheduled cleanup functions:
   ```bash
   npx firebase-tools deploy --only functions:deleteExpiredOrders,functions:deleteExpiredVisitorAnalytics --project YOUR_FIREBASE_PROJECT_ID
   ```
   Order saving uses Firestore directly and does not require Cloud Functions or a Firebase billing-plan upgrade. Firestore rules verify each product's current price and options, limit an order to 10 cart lines, and restrict customers to their own records. The optional order cleanup permanently deletes orders older than six calendar months. Visitor analytics is anonymous (no visitor names, email addresses, or IP addresses); the Visitors panel shows the last seven days, and Settings contains visitor activity history retained for 90 days. Expired analytics records and their separate anonymous Firebase Auth users are deleted daily. Deploying scheduled Cloud Functions requires a Firebase project on the Blaze plan and billing enabled for Cloud Scheduler. Customers can delete only their own orders; admins can delete any order and read visitor analytics.
8. To grant admin access, sign in with the intended admin account, open `/admin`, and copy the displayed UID. In Firestore Console create `admins/{UID}` with the boolean field `enabled: true`. Admin documents cannot be written through the app. `VITE_ADMIN_EMAIL` only redirects that email to the dashboard after sign-in; it does not grant admin permissions.

Admins can add, edit, and delete catalog products; product and color-variant images upload to Cloudinary and their secure URLs are saved in Firestore. Each product requires a seller-entered delivery date, one or more sizes, and a primary color associated with its main image. The delivery date appears in product, cart, checkout, account, and order detail views, and is saved with each ordered item for late-order reporting. Adding other colors is optional; each additional color requires its own swatch and image, which appears when shoppers select that color. Product and variant images are limited to 5 MB each. Configure the unsigned preset to restrict allowed formats and file size. Deleting/replacing a product or variant image does not delete the Cloudinary asset; clean up unused assets from Cloudinary Media Library. Products are public to read and only enabled admins can write them. If the products collection is empty, the storefront temporarily displays sample products; add a live item or import the sample catalog from Admin → Products to start managing the Firestore catalog.

Checkout saves the order in Firestore before showing a prefilled WhatsApp message to the configured seller number. The customer must click the WhatsApp button to send it. Firestore rules verify item prices against the live catalog and prevent order-total tampering. If Firebase rejects an order write, checkout offers a clearly marked WhatsApp request that is not shown as a saved order. Checkout offers a monochrome PDF order slip with a QR code linking to order tracking, customer contact and delivery details, products, discounts, COD total, recorded advance, and remaining balance. Enabled admins can record the total advance received after confirming it with the customer and print or download an updated slip; the remaining balance is calculated automatically. This slip is not proof of payment: the site supports Cash on Delivery only, and any remaining balance is due on delivery. Customers can review their order using their signed-in account; only enabled admins can list all orders. Cart and wishlist are saved in the current browser. The Firebase web configuration is kept in the ignored local `.env`; `.env.example` contains placeholders.

## Included
- Storefront home, live shop/category filtering, product details, persistent wishlist/cart and checkout
- Admin product create/edit/delete with Cloudinary image upload
- Email/password and Google sign-in UI
- Separate admin dashboard with product/category/order/visitor analytics/settings sections
- Responsive dark luxury styling
- Sample products and remote demo photography

## Before production
This project currently supports COD orders only; it is not a payment processor or a complete production commerce backend. Firestore rules validate order items against current product prices, but stock reservation, shipping integrations, tax/refund handling, and other fulfillment workflows still require additional trusted backend code and service credentials. Configure Firebase, deploy the Firestore rules, add the admin UID document, and test the whole flow with non-production data before launch. Replace demo photos with product images you are authorized to use.
