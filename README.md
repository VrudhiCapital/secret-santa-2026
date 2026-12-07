# Secret Santa 2026

Next.js (App Router) + TypeScript + Tailwind + Framer Motion. Data lives in Upstash Redis on Vercel.

## Run locally
    npm install
    cp .env.example .env.local   # optional locally; without Redis it uses in-memory storage
    npm run dev                  # http://localhost:3000   HR page: /admin  (dev password: admin123)

## Deploy
Push to GitHub, import in Vercel, add Upstash Redis from the Storage tab, set ADMIN_PASSWORD and SESSION_SECRET, redeploy.

HR adds `Name, personal email` per line in /admin and opens the draw. Employees type their personal email on the home page; each gets a random match at that moment.

Event details (budget, date, office name) are in `lib/config.ts`.
