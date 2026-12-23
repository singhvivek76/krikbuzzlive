# Krikbuzz Live

A full-stack real-time cricket experience built with React, Vite, Tailwind CSS, Express, Socket.IO, and MongoDB.

## Setup

```bash
npm install
npm install --prefix server
npm install --prefix client
cp .env.example server/.env
npm run dev
```

The app runs at `http://localhost:5173`. The API and WebSocket server runs at `http://localhost:5000`.

MongoDB is optional for local demo use. If `MONGO_URI` is not set or MongoDB cannot be reached, the server uses a temporary in-memory store while keeping all live features functional.

## Environment setup

Copy `.env.example` to `.env`, then set private values for `MONGO_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `GROQ_API_KEY`. Never commit `.env`.

Use the configured admin account at `/admin` to access manual match simulation.
