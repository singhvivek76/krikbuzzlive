# Krikbuzz Live

Krikbuzz Live is a full-stack cricket experience for live ball-by-ball match coverage, scorecards, predictions, fan chat, leaderboards, and AI match assistance.

## Project detail

### Technology

| Area | Technology |
|---|---|
| Client | React 18, Vite, React Router, Tailwind CSS, Axios, Recharts |
| Server | Node.js, Express, Socket.IO |
| Database | MongoDB with Mongoose |
| Authentication | JWT and bcrypt |
| AI | Groq API |

### Main features

- Live demo match with score, wickets, overs, run rate, and required run rate
- Ball-by-ball feed and delivery commentary
- Ball scorecard and batting/bowling statistics
- Over-run prediction with point scoring
- Prediction history and leaderboard
- Admin-only match simulation
- Signed-in fan and admin match restart
- Fan chat and MongoDB chat history
- AI cricket questions and AI prediction suggestions
- Voice input for Ask The Match
- Responsive desktop and mobile interface
- Light and dark themes

## Project structure

```text
.
├── client/
│   ├── public/
│   └── src/
├── server/
│   ├── api/
│   ├── models.js
│   └── server.js
├── .env
├── package.json
└── README.md
```

## Local setup

### 1. Install dependencies

Run from the repository root:

```bash
npm install
npm install --prefix server
npm install --prefix client
```

### 2. Configure environment variables

Copy `.env.example` to `.env`:

```bash
copy .env.example .env
```

PowerShell also supports:

```powershell
Copy-Item .env.example .env
```

Set your private values in the root `.env` file:

| Variable | Required | Purpose |
|---|---:|---|
| `PORT` | No | Local Express port; defaults to `5000` |
| `MONGO_URI` | No | MongoDB Atlas or local MongoDB connection string |
| `JWT_SECRET` | Yes | Secret used to sign login and authentication tokens |
| `ADMIN_EMAIL` | Yes | Administrator login email |
| `ADMIN_PASSWORD` | Yes | Administrator login password |
| `GROQ_API_KEY` | No | Enables Groq AI commentary and predictions |
| `GROQ_MODEL` | No | Groq model name; defaults to `openai/gpt-oss-20b` |
| `CLIENT_URL` | No | Allowed production client origin |
| `VITE_API_URL` | Client | Backend API origin, for example `http://localhost:5000` |
| `VITE_ENABLE_WEBSOCKET` | No | Set to `true` on a persistent server with Socket.IO |

Never commit `.env`, database credentials, JWT secrets, or API keys.

MongoDB is optional. If `MONGO_URI` is missing or unavailable, the server uses temporary in-memory state. Persistent users, chat, predictions, and match state require MongoDB.

### 3. Start development

```bash
npm run dev
```

Open:

- Client: `http://localhost:5173`
- API: `http://localhost:5000`
- Health check: `http://localhost:5000/api/health`

The client and server start together using the root `concurrently` script.

## Test logins

### Fan account

Create a fan account through `/signup`.

Fans can:

- View live match data
- Submit match predictions
- Open prediction history
- Chat in Fan Zone
- Ask match questions
- View the leaderboard and profile

### Administrator account

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, then sign in at `/login`.

Administrators can use `/admin` for:

- Generate one delivery
- Restart the demo match
- Access administrator-only controls

Do not use the administrator account for normal fan testing.

## Feature status

| Feature | Status | Notes |
|---|---|---|
| Local live match | Working | Requires a persistent Node server for automatic updates |
| REST API | Working | Available at `/api/*` |
| Socket.IO updates | Working locally | Requires a persistent host and WebSocket support |
| MongoDB persistence | Optional/working | Required for persistent users, chat, predictions, and match state |
| In-memory fallback | Working | Data resets when the server process restarts |
| Fan authentication | Working | JWT protected API routes |
| Administrator controls | Working | Protected server-side by role |
| New match restart | Working | Available to signed-in admin and fan accounts |
| Prediction submission | Working | Stored by innings and over |
| Prediction scoring | Working | Scores predictions after an over completes |
| Prediction history | Working | Loads the signed-in fan's MongoDB history |
| Leaderboard | Working | Built from stored prediction results |
| Fan chat | Working | Stored in MongoDB when configured |
| Match restart | Working | Signed-in admins and fans |
| AI commentary | Optional | Uses Groq only when `GROQ_API_KEY` is configured |
| AI predictions | Optional | Falls back to match-data responses when unavailable |
| Ask The Match | Working | Uses match facts, with optional Groq-based answers |

## AI usage

The project uses Groq for these features:

1. **Ball commentary**
   - A concise cricket commentary sentence is generated from actual delivery facts.
   - Commentary includes runs, wickets, wides, no-balls, batter, and bowler.

2. **Next-over prediction**
   - Groq receives a match snapshot.
   - It returns a run bucket: `0-5`, `6-10`, or `11+`.

3. **Ask The Match**
   - Match facts are used for deterministic answers.
   - Groq can generate additional commentary and conversational responses only when its API key is configured.

If `GROQ_API_KEY` is not set or Groq is unavailable, the application uses built-in commentary and match-data fallbacks where implemented.

## Deployment

### Recommended production setup

Use Vercel for the React client and a persistent Node host, such as Render or Railway, for the Express and Socket.IO server.

Vercel serverless functions are not recommended for the match simulator because `setInterval()` and in-memory state cannot remain continuously active.

### Persistent server

Render or Railway settings:

```text
Root Directory: server
Install/Build: npm install
Start Command: node server.js
Node.js: 22 or newer
```

Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `JWT_SECRET`, `MONGO_URI`, `GROQ_API_KEY`, `GROQ_MODEL`, and `CLIENT_URL` on the server.

### Vercel client

Vercel client settings:

```text
Root Directory: client
Framework Preset: Vite
Install Command: npm install
Build Command: npm run build
Output Directory: dist
```

Set:

```text
VITE_API_URL=https://your-persistent-server-url
VITE_ENABLE_WEBSOCKET=true
```

## API overview

```text
GET  /api/health
POST /api/auth/signup
POST /api/auth/login
GET  /api/matches
GET  /api/matches/:id/balls
GET  /api/matches/:id/chat
POST /api/matches/:id/chat
GET  /api/matches/:id/leaderboard
POST /api/matches/:id/predictions
GET  /api/matches/:id/predictions/history
POST /api/matches/:id/predictions/ai
POST /api/matches/:id/ask
POST /api/matches/:id/simulate
POST /api/matches/:id/restart
```

Match simulation is restricted to administrators. Match restart requires any signed-in account. Both routes are protected by JWT authentication.

## Verification

Before deployment, verify:

```bash
npm run build
npm start
```

Then test signup/login, live match updates, chat, predictions, prediction history, leaderboard, AI questions, admin simulation, and shared admin/fan match restart.
