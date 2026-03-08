# Firebase Cloud Functions – AI (O+)

AI is called only from Firebase Cloud Functions; the mobile app never sees the OpenAI API key. Rate limit: **20 calls per user per day** (both `getOutfitAdvice` and `getBudgetShoppingPlan` combined).

---

## 1. Install Firebase CLI and login

```bash
npm install -g firebase-tools
firebase login
```

---

## 2. Initialize / link project (if not already)

From the **project root** (where `firebase.json` and `.firebaserc` are):

```bash
# Confirm project
firebase use default
# Or set project explicitly:
firebase use oplus-3b22d
```

---

## 3. Install Functions dependencies and build

```bash
cd functions
npm install
npm run build
cd ..
```

---

## 4. Set OpenAI API key (Secret Manager)

**Do not commit the API key.** Use Firebase Secret Manager:

```bash
# Set the secret (you will be prompted to enter the value)
firebase functions:secrets:set OPENAI_API_KEY
```

When prompted, paste your OpenAI API key and press Enter. Redeploy after setting:

```bash
cd functions
npm run build
cd ..
firebase deploy --only functions
```

---

## 5. Deploy Functions

From **project root**:

```bash
npm run deploy --prefix functions
```

Or:

```bash
cd functions
npm run build
cd ..
firebase deploy --only functions
```

---

## 6. Optional: use Firebase config instead of Secret

If you prefer Firebase config (less secure than Secret Manager; not recommended for production):

```bash
firebase functions:config:set openai.api_key="YOUR_OPENAI_API_KEY"
```

Then in code you would use `functions.config().openai.api_key` instead of `defineSecret`. **Prefer Secret Manager** for app store release.

---

## Summary of commands (copy-paste)

**Bash / Git Bash:**
```bash
# One-time: install CLI and login
npm install -g firebase-tools
firebase login

# One-time: set OpenAI key (prompted for value)
firebase functions:secrets:set OPENAI_API_KEY

# From project root: install deps, build, deploy
cd functions && npm install && npm run build && cd ..
firebase deploy --only functions
```

**PowerShell (Windows):** use `;` instead of `&&`, or run steps separately:
```powershell
npm install -g firebase-tools
firebase login
firebase functions:secrets:set OPENAI_API_KEY
cd functions; npm install; npm run build; cd ..
firebase deploy --only functions
```

Or from project root: `npm run deploy:functions` (after `npm run functions:install` once).

---

## Rate limiting

- Stored in Firestore: `users/{uid}/aiUsage/{YYYY-MM-DD}` with field `count`.
- Limit: **20** calls per user per calendar day (UTC).
- When exceeded, the callable returns a **resource-exhausted** error with message:  
  `You have reached the daily limit of 20 AI requests. Try again tomorrow.`

Ensure Firestore rules allow the **backend (Admin SDK)** to read/write `users/{uid}/aiUsage`. The mobile app does **not** need read/write access to this subcollection; only Cloud Functions use it.

---

## Troubleshooting: "Drippy isn't reachable" / "Check your connection"

If the app says Drippy isn't reachable or to check your connection:

1. **Deploy the functions**  
   Run `firebase deploy --only functions` from the project root. The app only works once `getOutfitAdvice` (and optionally `getBudgetShoppingPlan`) are deployed.

2. **Set the OpenAI secret**  
   If you didn’t set `OPENAI_API_KEY`, the backend can return an error. Run:
   ```bash
   firebase functions:secrets:set OPENAI_API_KEY
   ```
   then redeploy: `firebase deploy --only functions`.

3. **Region**  
   The app calls Functions in **us-central1** by default (`src/services/firebase.ts`). If you deployed to another region (e.g. `europe-west1`), change:
   ```ts
   export const functions = getFunctions(app, "us-central1");
   ```
   to your region, e.g. `getFunctions(app, "europe-west1")`.

4. **Logs**  
   In Metro/terminal you’ll see `Drippy request failed:` with the real error (`code` and `message`). Use that to tell whether it’s network, auth, or backend.
