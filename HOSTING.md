# Hosting RetinAI for free

RetinAI has four parts. Each maps to a free tier:

| Part | Folder | Free host | Notes |
|------|--------|-----------|-------|
| Frontend (React/Vite) | `frontend/` | **Vercel** (or Netlify / Cloudflare Pages) | Static build, instant, generous free tier |
| Backend (Node/Express) | `backend-node/` | **Render** free Web Service | Sleeps after 15 min idle → ~30–60s cold start |
| Database (MongoDB) | — | **MongoDB Atlas M0** | Already in use ✅ |
| ML service (Python/TensorFlow) | `backend-node/ml_service/` | **Hugging Face Spaces** (free CPU, 16 GB) | Heaviest part; optional — app works without it, predictions just return “ML unavailable” |

---

## 1. Database — MongoDB Atlas (done)
You already use Atlas. In **Network Access**, allow `0.0.0.0/0` (or Render's IPs) so the deployed backend can connect.

## 2. Backend — Render
1. Push the repo to GitHub.
2. Render → **New → Web Service** → connect the repo.
3. **Root Directory:** `backend-node`  ·  **Build:** `npm install`  ·  **Start:** `node server.js`
4. Add **Environment Variables** (from your `.env`):
   - `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`
   - `GEMINI_API_KEY`, `GEMINI_MODEL`
   - `GOOGLE_CLIENT_ID`
   - `ML_SERVICE_URL` → your Hugging Face Space URL (or leave unset)
   - `FRONTEND_URL` → your Vercel URL (used for CORS, see below)
5. Deploy → note the URL, e.g. `https://retinai-api.onrender.com`.

**CORS:** in `backend-node/server.js`, make sure the Vercel domain is allowed. Update the cors origin list to include `process.env.FRONTEND_URL`, e.g.:
```js
app.use(cors({ origin: ['http://localhost:3000','http://localhost:5173', process.env.FRONTEND_URL].filter(Boolean), credentials: true }));
```

**Keep it awake (smooth):** free Render sleeps. Create a free cron at **cron-job.org** that GETs `https://retinai-api.onrender.com/api/health` every 10 minutes.

## 3. Frontend — Vercel
1. Vercel → **New Project** → import the repo.
2. **Root Directory:** `frontend`  ·  Framework preset: **Vite**  ·  Build: `npm run build`  ·  Output: `dist`
3. **Environment Variables:**
   - `VITE_API_URL` → your Render backend URL (e.g. `https://retinai-api.onrender.com`)
   - `VITE_GOOGLE_CLIENT_ID` → your Google OAuth client ID
4. Deploy → you get `https://retinai.vercel.app`.
5. Put that URL into the backend's `FRONTEND_URL` env (step 2) and redeploy the backend.

**Google login:** in Google Cloud → Credentials → your OAuth client → add the Vercel URL to **Authorized JavaScript origins**. Also add it to **OAuth consent screen → Test users** (or publish the app).

## 4. ML service — Hugging Face Spaces (optional, heaviest)
1. huggingface.co → **New Space** → SDK: **Docker** (or Gradio).
2. Upload `ml_service/` (app + `requirements.txt`) and the model file `best_vgg16_retina.keras`.
3. Expose the predict endpoint; copy the Space URL.
4. Set `ML_SERVICE_URL` on Render to that URL and redeploy the backend.

> Tip: the model file is large — use **Git LFS** or the Space's file upload. Free CPU Spaces sleep after ~48h idle and wake on the next request.

---

## Free, smooth checklist
- [ ] Atlas network access opened
- [ ] Backend on Render with all env vars + cron keep-alive
- [ ] Frontend on Vercel with `VITE_API_URL` + `VITE_GOOGLE_CLIENT_ID`
- [ ] `FRONTEND_URL` set on backend + CORS updated
- [ ] Google OAuth origins + test users updated
- [ ] (Optional) ML on Hugging Face, `ML_SERVICE_URL` set

The ophthalmologist finder needs **no hosting/keys** — it calls OpenStreetMap + Google Maps directly from the browser.
