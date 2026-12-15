# Firebase Setup & Deployment Guide

This guide details configuring and deploying the Firebase backend services for **AegisSafe (Smart Emergency Detection)**.

---

## 1. Prerequisites

1. Node.js v18+ installed on your development machine.
2. Firebase CLI:
   ```powershell
   npm.cmd install -g firebase-tools
   ```
3. A Google Cloud / Firebase account with a project created at [Firebase Console](https://console.firebase.google.com).

---

## 2. Authentication Configuration

In Firebase Console > **Authentication** > **Sign-in method**:
1. Enable **Email/Password**.
2. (Optional) Customize the password reset email template with your branding.
3. Under **Settings** > **Authorized domains**, ensure `localhost` and your production domain are listed.

---

## 3. Cloud Firestore Database

In Firebase Console > **Firestore Database**:
1. Click **Create database**.
2. Select **Production mode** (security rules will be deployed from `firestore.rules`).
3. Choose a region closest to your users (e.g., `asia-south1` or `us-central1`).

---

## 4. Deploying Security Rules & Indexes

From the project root in Windows PowerShell:

```powershell
# Login to Firebase
firebase login

# Associate with your Firebase project
firebase use --add

# Deploy Firestore Security Rules & Indexes
firebase deploy --only firestore
```

---

## 5. Cloud Functions Configuration & Deployment

The Cloud Functions manage trusted server-side emergency validation and notification dispatches:

```powershell
cd functions
npm.cmd install
cd ..

# Set Environment Secrets / Config for notification providers (if using Twilio / SendGrid)
firebase functions:config:set twilio.sid="AC_MOCK_OR_REAL_SID" twilio.token="AUTH_TOKEN" twilio.phone="+1234567890"
firebase functions:config:set sendgrid.key="SG_REAL_OR_MOCK_KEY" sendgrid.from="alerts@aegissafe.internal"

# Deploy Functions
firebase deploy --only functions
```

---

## 6. Environment Variables (`.env`)

Copy `.env.example` to `.env` in the project root:

```ini
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=your-app.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-app
VITE_FIREBASE_STORAGE_BUCKET=your-app.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=1234567890
VITE_FIREBASE_APP_ID=1:1234567890:web:abcdef123456
VITE_FIREBASE_MEASUREMENT_ID=G-XXXXXXXXXX
```

> **Note**: AegisSafe includes an intelligent local fallback simulator mode. If Firebase environment variables are not provided or are set to demo defaults, the application functions in a sandbox environment with local persistent state, without crashing.
