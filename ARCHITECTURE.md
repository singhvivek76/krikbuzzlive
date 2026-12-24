# Krikbuzz Live Architecture

## System overview

```mermaid
flowchart LR
    U[Fan or Admin Browser] -->|HTTPS, Axios| C[React/Vite Client]
    C -->|REST /api/*| S[Express API]
    C -->|Socket.IO /ws| S

    S -->|Mongoose| M[(MongoDB)]
    S -->|Groq API| G[Groq AI]

    subgraph Client
        C
    end

    subgraph Server
        S
    end

    subgraph External
        M
        G
    end
```

The browser application is deployed separately from the Node server. The client calls REST endpoints for match data and can use Socket.IO for real-time events. MongoDB provides durable data, while in-memory Maps provide temporary local-server state.

## Components

### React/Vite client

The client is in `client/`. It provides:

- Match scoreboard and scorecard
- Ball-by-ball feed
- Prediction submission and history
- Leaderboard
- Fan chat
- Ask-the-Match interface
- Admin simulation controls
- Admin/fan match restart
- Authentication and protected routes

The client has two live-update modes:

1. Socket.IO mode for a persistent server.
2. Three-second REST polling mode for serverless or WebSocket-constrained hosting.

The polling mode requests match, ball, chat, and leaderboard data.

### Express server

The server is in `server/`. It combines:

- REST API endpoints
- JWT authentication
- Password hashing
- CORS validation
- Socket.IO event emission
- Match simulation
- Groq commentary and AI questions
- MongoDB persistence
- In-memory fallback state

The demo match is identified by the match ID `demo`.

### Socket.IO namespace

The server exposes a `/ws` namespace. It emits:

- `match` for match-state changes
- `ball` for each generated delivery
- `chat` for new fan messages
- `leaderboard` for prediction rankings
- `commentary` for completed AI commentary

Socket.IO is recommended for persistent server deployments. Vercel serverless functions do not guarantee persistent WebSocket connections.

### Groq integration

Groq is used only when `GROQ_API_KEY` is configured.

It supports:

- Ball commentary
- Next-over prediction buckets
- Conversational match questions

Without Groq, the server uses fallback commentary and deterministic match-data answers.

### MongoDB

MongoDB is the durable system of record when `MONGO_URI` is configured. It stores:

- Users
- Match state
- Ball records
- Predictions
- Chat messages

If MongoDB is unavailable, the server falls back to in-memory Maps and arrays.

## Data model

```mermaid
erDiagram
    USER ||--o{ PREDICTION : submits
    USER ||--o{ CHAT : sends
    MATCH ||--o{ BALL : contains
    MATCH ||--o{ PREDICTION : receives
    MATCH ||--o{ CHAT : receives

    USER {
        ObjectId _id PK
        string name
        string email
        string password
        string role
        string avatar
    }

    MATCH {
        ObjectId _id PK
        string matchId UK
        mixed state
        mixed teamA
        mixed teamB
        string status
        number score
        number wickets
        number legalBalls
    }

    BALL {
        ObjectId _id PK
        string matchId
        number seq
        number innings
        number over
        number ball
        mixed batter
        mixed bowler
        number totalRuns
        mixed wicket
    }

    PREDICTION {
        ObjectId _id PK
        ObjectId userId FK
        string matchId
        number innings
        number over
        string bucket
        number actualRuns
        number points
        string status
    }

    CHAT {
        ObjectId _id PK
        ObjectId userId FK
        string matchId
        string name
        string text
        date createdAt
    }
```

### Match state

The `Match.state` field stores a serialized snapshot containing:

- Current innings
- Score
- Wickets
- Legal balls
- Target
- Current batsmen
- Current bowler
- Striker state
- Batter statistics
- Bowler statistics
- Completed/active state

`Ball` stores the sequence-level delivery history. `Prediction` stores each fan's over prediction. `Chat` stores the fan chat history.

## Match progression flow

```mermaid
sequenceDiagram
    participant Browser
    participant Client
    participant Server
    participant MongoDB

    Browser->>Client: Load match page
    Client->>Server: GET /api/matches
    Server->>MongoDB: Restore match state
    MongoDB-->>Server: Saved state
    Server-->>Client: Match snapshot

    loop Every delivery
        Client->>Server: Poll /api/matches/demo/tick
        Server->>Server: Restore state and generate delivery
        Server->>MongoDB: Persist match and ball
        Server-->>Client: Updated match snapshot
        Client-->>Browser: Update scorecard and feed
    end

    opt Match completes
        Server-->>Client: Completed state and result
        Client-->>Browser: Show result and restart button
    end
```

On a persistent server, `setInterval()` generates deliveries continuously. On Vercel serverless deployment, `/api/matches/:id/tick` advances the match when a browser polling request arrives.

## Authentication and authorization

Passwords are hashed with bcrypt. Login returns a JWT containing:

- User ID
- Name
- Role

Protected API routes verify the bearer token.

Authorization rules:

| Operation | Requirement |
|---|---|
| View match and scorecard | Public |
| Submit prediction | Signed-in user |
| View prediction history | Signed-in user |
| Post chat message | Signed-in user |
| Ask match AI | Signed-in user |
| Generate a delivery | Administrator |
| Restart match | Signed-in admin or fan |

## REST and real-time communication

REST endpoints are the fallback and initial-load channel:

- Match snapshot
- Ball history
- Chat history
- Leaderboard
- Predictions
- Authentication
- Match actions

Socket.IO is the push channel on persistent hosts:

- Match events
- Ball events
- Commentary updates
- Chat events
- Leaderboard events

When WebSocket updates are disabled, the client polls every three seconds.

## Deployment architecture

```mermaid
flowchart TB
    V[Vercel Client Hosting] -->|REST/Polling| P[Persistent Server on Render or Railway]
    V -->|Optional WebSocket| P
    P --> DB[(MongoDB Atlas)]
    P --> AI[Groq API]
```

The recommended production deployment is:

- Vercel for the React client
- Render or Railway for the Express/Socket.IO server
- MongoDB Atlas for persistence
- Groq for optional AI features

The server can also be deployed to Vercel as serverless functions, but this mode loses reliable persistent timers and WebSockets.

## Trade-offs

### Persistent server versus serverless

Advantages of Render/Railway:

- Continuous `setInterval()` match updates
- Reliable Socket.IO sessions
- Predictable in-process state
- Better real-time fan chat

Trade-offs:

- Continuous hosting cost
- Server lifecycle management
- Horizontal scaling requires shared state

Advantages of Vercel serverless:

- Simple client-side deployment
- Automatic scaling
- Low management overhead

Trade-offs:

- Cold starts
- No persistent timers
- No reliable persistent WebSockets
- Multiple instances may observe independent memory state
- Browser polling is required for match ticks

### MongoDB state versus in-memory state

Advantages of MongoDB:

- Survives refreshes and cold starts
- Shared across server instances
- Durable chat and prediction history

Trade-offs:

- Database latency
- MongoDB connection cost
- Need to handle write failures
- Increased complexity

Advantages of in-memory state:

- Fast local reads and writes
- Simple development setup

Trade-offs:

- Lost on restart
- Not shared across server instances
- Unsuitable for production serverless scaling

### Polling versus Socket.IO

Advantages of polling:

- Works in serverless deployments
- Easy to recover after temporary connection failures

Trade-offs:

- Higher API request volume
- Three-second update delay
- Less efficient than push events

Advantages of Socket.IO:

- Low-latency events
- Efficient live updates
- Replay support by sequence number

Trade-offs:

- Persistent connection requirement
- Hosting provider WebSocket support
- Reconnection complexity

## Scalability considerations

Current limitations:

- Match state is primarily based on an in-memory demo object.
- A Map stores current predictions and a Map stores users in fallback mode.
- Chat is primarily memory-backed, with MongoDB history available.
- The match simulator is not distributed with a scheduler or queue.
- MongoDB state writes are not transactional.
- Socket.IO events are not backed by Redis adapters.

Recommended future improvements:

1. Move the demo match to a dedicated MongoDB match document.
2. Use Redis for ephemeral real-time state and prediction locking.
3. Use a distributed scheduler or cron job for match deliveries.
4. Use Redis for Socket.IO horizontal scaling.
5. Add OpenAPI or typed API contracts.
6. Add automated integration and load tests.
7. Add structured logging and metrics.
8. Add rate limiting per authenticated user.
