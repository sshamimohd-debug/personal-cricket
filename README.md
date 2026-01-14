# MPGB Premier League – Web App (GitHub Pages)

This is a **static PWA** (no build step) for the MPGB Premier League cricket tournament.

## What’s included
- Fixtures (Group A–D) + Venues
- Points Table (auto-calculated from saved match results)
- Full rules (structured from the official PDFs)
- Nomination Form (print/save as PDF)
- Ball-by-ball scoring (Admin PIN)

## Data source (Single Source of Truth)
The official PDFs are included in `/docs/` and linked inside the app:
- `IOM_02.01.2026_MPGB_Premier_League.pdf`
- `MPGB_Premier_League_Revised_Schedule.pdf`

## Run locally
Just open `index.html` in a browser.
> Note: Some browsers restrict `fetch()` from `file://`. If that happens, run a local server:
- VS Code → Live Server, or
- Python: `python -m http.server 8000`

Then open `http://localhost:8000`.

## Deploy on GitHub Pages
1. Create a new repo (e.g., `mpgb-premier-league`).
2. Upload all files from this folder to the repo root.
3. GitHub → **Settings → Pages**
4. Source: **Deploy from a branch**
5. Branch: `main` and folder `/root`
6. Save. Your site will be available on GitHub Pages URL.

## Admin / Scoring
- Admin PIN is stored in browser local state.
- Default PIN: `1127` (change it in Admin → Settings after first login).
- Scores are stored in LocalStorage (offline-friendly).
- For multi-device live scoring, you can later connect Firebase.

## Customize
- Tournament data: `data/tournament.json`
- Theme: `css/theme.css`
