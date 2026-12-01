# Serene Book Website

A full-stack book reading and bookstore platform where readers can buy **physical print editions**, unlock **soft copies** in a serene built-in web reader, save books to a **wishlist** & **personal library**, and check out via **Sandbox** or **Stripe Test Mode**.

## Tech Stack
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router
- **Backend:** FastAPI, SQLAlchemy 2.0, SQLite, PyJWT, bcrypt, Stripe SDK

## Quick Start

### 1. Run Backend (FastAPI + SQLite)
```bash
cd backend
cp .env.example .env   # Optional: customize secrets or add STRIPE_SECRET_KEY
.venv/bin/uvicorn app.main:app --reload --port 8000
```
On first startup, SQLite (`backend/serene_books.db`) is automatically created and seeded with 10 curated books, chapters, sample reviews, and demo accounts:
- **Demo Reader:** `reader@serenebook.in` / `SereneReader!2026`
- **Demo Admin:** `admin@serenebook.in` / `SereneAdmin!2026`

### 2. Run Frontend (React + TypeScript + Tailwind CSS)
```bash
cd frontend
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

### 3. Run Automated Backend Tests
```bash
backend/.venv/bin/pytest backend/tests/test_api.py -v
```

### 4. Production Frontend Build Check
```bash
npm --prefix frontend run build
```
