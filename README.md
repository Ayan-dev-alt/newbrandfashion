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
The app uses Firebase Authentication (email/password and Google) and Cloud Firestore for checkout orders and the admin order dashboard. Customers must sign in before placing an order.

1. In Firebase Console, confirm that the web app matches the values in `.env`.
2. Enable the Email/Password and Google Authentication providers.
3. To use both methods for one admin account, create the email/password account first. If Google reports that the email already exists, sign in with the existing password when prompted; the app links Google to that account.
4. Create the Cloud Firestore database.
5. Deploy the included Firestore rules:
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules --project YOUR_FIREBASE_PROJECT_ID
   ```
6. To grant admin access, sign in with the intended admin account, open `/admin`, and copy the displayed UID. In Firestore Console create `admins/{UID}` with the boolean field `enabled: true`. Admin documents cannot be written through the app. `VITE_ADMIN_EMAIL` only redirects that email to the dashboard after sign-in; it does not grant admin permissions.

Checkout stores the order in Firestore before opening the WhatsApp order message. If Firebase rejects the write, the error is shown and WhatsApp is not opened as if the order had been saved. Orders are readable only by enabled admins. The Firebase web configuration is kept in the ignored local `.env`; `.env.example` contains placeholders.

## Included
- Storefront home, shop/category filtering, product details, wishlist, cart and checkout views
- Email/password and Google sign-in UI
- Separate admin dashboard with product/category/order/settings sections
- Responsive dark luxury styling
- Sample products and remote demo photography

## Before production
This is a runnable front-end foundation, not a deployed store. Replace demo photography with client-approved product images, deploy Firestore rules, enable the listed Firebase Authentication providers, grant admin access in Firestore, and test real order flows. Payment gateway integration is not included; client-submitted order totals must not be used as payment confirmation.
