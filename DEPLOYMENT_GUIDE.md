# ShipIntel — Vercel Deployment Guide

ShipIntel is engineered to deploy as a **single Vercel project** with zero external Python servers, databases, or paid APIs.

## Why It Fits Vercel Hobby Plan
- **Root Directory:** `web`
- **Inference Engine:** Pure TypeScript Gradient Boosting tree evaluator (`web/lib/ml-inference.ts`) reading `web/public/models/model_export.json` (**93.0 KB**).
- **Historical Data:** Static JSON analytics artifacts + `cleaned_data.csv` (**440 KB**) served from `web/public/data/`.
- **Stateless API:** All 9 route handlers in `web/app/api/` are stateless and read-only.

## Step-by-Step Deployment

1. **Push repository to GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial ShipIntel release"
   git branch -M main
   git remote add origin <YOUR_GITHUB_REPO_URL>
   git push -u origin main
   ```
2. **Import into Vercel:**
   - Open [vercel.com/new](https://vercel.com/new) and select your GitHub repository.
   - Set **Root Directory** to `web`.
   - Framework Preset: **Next.js** (auto-detected).
   - Install Command: `npm ci`
   - Build Command: `npm run build`
   - No required environment variables.
3. **Deploy & Verify:**
   - Click **Deploy**.
   - Once live, verify `/api/health` returns `{"status":"ok","model_name":"Gradient Boosting",...}` and test `/predict` and `/shipments`.
