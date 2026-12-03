# New Brand Fashion

A React + Vite e-commerce starter built around the supplied black-and-gold fashion storefront design.

## Run locally
1. Install Node.js (LTS).
2. Extract this ZIP and open the `new-brand-fashion` folder in VS Code.
3. Open Terminal in that folder and run:
   ```bash
   npm install
   ```
4. Copy `.env.example` to `.env` and add your Firebase web-app configuration.
5. Run:
   ```bash
   npm run dev
   ```
6. Open the localhost URL shown in the terminal.

## Firebase setup
In Firebase Console:
- Create a project and register a Web app.
- Enable Authentication > Email/Password and Google providers.
- Create a Cloud Firestore database.
- Enable Storage.
- Copy the web app config values into `.env`.

The app includes Firebase initialization and email/Google sign-in helpers. Admin access is deliberately NOT granted by a browser-side email check alone. For production, assign the admin custom claim using a trusted Admin SDK environment (for example, a protected Cloud Function) and enforce it in Firestore/Storage Security Rules. The configured admin email is `newbrandfashion38@gmail.com`.

## Included
- Storefront home, shop/category filtering, product details, wishlist, cart and checkout views
- Email/password and Google sign-in UI
- Separate admin dashboard with product/category/order/settings sections
- Responsive dark luxury styling
- Sample products and remote demo photography

## Before production
This is a runnable front-end foundation, not a deployed store. Replace demo photography with client-approved product images, connect Firebase credentials, deploy secure rules/functions, configure WhatsApp number, and test real order flows. Payment gateway integration is not included.
