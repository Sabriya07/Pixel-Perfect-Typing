# Pixel Perfect Typing

Pixel Perfect Typing is a full-stack typing practice and multiplayer racing application. It helps users test typing speed, improve accuracy, track personal progress, and compete in real-time head-to-head typing races.

The project is built with a React + Vite frontend, an Express + TypeScript backend, MongoDB for persistence, JWT authentication, and Socket.IO for live multiplayer updates.

## Features

- User registration and login with JWT authentication
- Solo typing test mode with live WPM, accuracy, timer, and error tracking
- Practice mode with character-by-character feedback and typing sounds
- Result popup after each typing session
- Saved typing history for logged-in users
- Personal dashboard with session count, best WPM, average accuracy, and average errors
- Global solo leaderboard ranked by WPM, accuracy, and errors
- Two-player multiplayer typing race rooms
- Live race progress, WPM, accuracy, and online status using Socket.IO
- Automatic countdown when both players join
- Match winner calculation and persisted multiplayer results
- Multiplayer leaderboard ranked by wins, average WPM, and best accuracy

## Tech Stack

### Frontend

- React 18
- TypeScript
- Vite
- Axios
- Socket.IO Client
- Chart.js / React Chart.js
- Lucide React
- Tailwind CSS tooling

### Backend

- Node.js
- Express
- TypeScript
- MongoDB
- Mongoose
- Socket.IO
- JWT
- bcryptjs
- dotenv

## Project Structure

```text
pixel_perfect_typing/
  backend/
    config/              MongoDB connection setup
    controllers/         Request handlers for auth, results, rooms, leaderboard
    middleware/          JWT authentication middleware
    models/              Mongoose models: User, Result, Match
    routes/              Express route definitions
    services/            In-memory multiplayer room store and room logic
    socket/              Socket.IO race event handling
    server.ts            Express and Socket.IO server entry point
    package.json
    .env.example

  frontend/
    src/
      components/        Navbar, auth modal, typing test, result popup
      pages/             Home, Test, Race, Dashboard, Leaderboard
      App.tsx            Page switching and global modal/result state
      main.tsx           React entry point
    vite.config.ts       Vite config and API proxy
    package.json

  README.md
  .gitignore
```

## Application Flow

### 1. Authentication Flow

1. User opens the app and clicks login/register from the navbar.
2. `AuthModal` sends credentials to the backend:
   - `POST /api/auth/register`
   - `POST /api/auth/login`
3. Backend validates the request, hashes passwords during registration, and issues a JWT.
4. Frontend stores the token, user id, name, and email in `localStorage`.
5. Protected actions such as saving results, viewing dashboard history, and multiplayer rooms use `Authorization: Bearer <token>`.

### 2. Solo Typing Test Flow

1. User goes to the Test page.
2. `TypingTest` loads text:
   - Test mode tries to fetch a random quote from Quotable.
   - Practice mode uses a fixed practice paragraph.
3. When the user starts typing, the timer begins.
4. The frontend calculates:
   - WPM from correct characters divided by five over elapsed minutes
   - Accuracy from correct typed characters
   - Errors from incorrect typed characters
   - Time elapsed and final time taken
5. When the typed input reaches the text length, the session finishes.
6. Logged-in users automatically save the result through `POST /api/results`.
7. A result popup displays the final WPM, accuracy, time, and errors.

### 3. Dashboard Flow

1. Logged-in user opens the Dashboard page.
2. Frontend calls `GET /api/results` with the JWT token.
3. Backend returns the user's saved results sorted by latest first.
4. Dashboard calculates and displays:
   - Total sessions
   - Best WPM
   - Average accuracy
   - Average errors
   - Recent session table

### 4. Leaderboard Flow

The Leaderboard page supports two scopes.

Solo leaderboard:

1. Frontend calls `GET /api/leaderboard?mode=test&scope=solo`.
2. Backend returns top solo test results sorted by WPM, accuracy, and fewer errors.
3. User names are populated from the `User` collection.

Multiplayer leaderboard:

1. Frontend calls `GET /api/leaderboard?scope=multiplayer`.
2. Backend aggregates completed `Match` documents.
3. Players are ranked by wins, average WPM, and best accuracy.

### 5. Multiplayer Race Flow

Multiplayer is a private two-player race built with REST APIs for room setup and Socket.IO for live race state.

Room creation:

1. Logged-in user clicks Create Room.
2. Frontend calls `POST /api/rooms/create`.
3. Backend creates an in-memory room with:
   - Six-character room code
   - Host user
   - Random race text
   - Waiting status
   - 120-second match timer
4. Frontend connects to the Socket.IO room using `joinRace`.

Room joining:

1. Second logged-in user enters the room code.
2. Frontend calls `POST /api/rooms/join`.
3. Backend validates the room and adds the player if there is space.
4. The second player also connects to the Socket.IO room using `joinRace`.

Race start:

1. When both players are present and connected, the backend starts a 3-second countdown.
2. Server broadcasts `roomState` updates during countdown.
3. After countdown, the room status becomes `active`.
4. Server emits `matchStarted` and starts a 120-second timeout.

During the race:

1. Each player types the same text.
2. Frontend calculates live progress, WPM, and accuracy.
3. Frontend emits `updateProgress`.
4. Backend updates the room state and broadcasts `roomState` to both players.

Race finish:

The race can finish in three ways:

- `all_finished` - both players complete the text
- `time_up` - 120-second timer ends
- `player_left` - a player disconnects during an active match

When finished:

1. Backend ranks players by WPM, then accuracy, then progress, then join time.
2. Winner is saved in the room state.
3. Backend persists the match to MongoDB.
4. Server emits `matchFinished`.
5. Frontend displays final result table and winner status.
6. Room is scheduled for cleanup after five minutes.

## Backend API

### Auth

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create a new user account |
| `POST` | `/api/auth/login` | Login and receive JWT token |

### Results

These routes require a bearer token.

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/results` | Save a solo typing result |
| `GET` | `/api/results` | Get current user's saved results |

### Leaderboard

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/leaderboard?mode=test&scope=solo` | Get solo test leaderboard |
| `GET` | `/api/leaderboard?scope=multiplayer` | Get multiplayer leaderboard |

### Rooms

These routes require a bearer token.

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/rooms/create` | Create a multiplayer room |
| `POST` | `/api/rooms/join` | Join a multiplayer room by code |
| `GET` | `/api/rooms/:roomCode` | Get current in-memory room state |
| `GET` | `/api/rooms/:roomCode/result` | Get persisted match result |

## Socket.IO Events

### Client to Server

| Event | Purpose |
| --- | --- |
| `joinRace` | Attach authenticated user socket to a room |
| `updateProgress` | Send live progress, WPM, and accuracy |
| `finishRace` | Mark player as finished |

### Server to Client

| Event | Purpose |
| --- | --- |
| `roomState` | Broadcast sanitized room state to players |
| `matchStarted` | Notify players that the race has started |
| `matchFinished` | Send final match result and winner |
| `roomError` | Send room or socket error message |

## Database Models

### User

Stores registered users.

- `name`
- `email`
- `password`
- timestamps

### Result

Stores solo typing test and practice results.

- `user`
- `wpm`
- `accuracy`
- `rawWpm`
- `mode`
- `duration`
- `timeTaken`
- `errors`
- timestamps

### Match

Stores completed multiplayer matches.

- `roomCode`
- `text`
- `status`
- `startedAt`
- `finishedAt`
- `finishedReason`
- `winner`
- `players`
- timestamps

Each match stores exactly two players with their WPM, accuracy, progress, completion status, and winner flag.

## Environment Variables

Create `backend/.env` using `backend/.env.example`.

```env
MONGO_URI=your_mongodb_connection_string
PORT=5000
JWT_SECRET=your_jwt_secret
```

Do not commit the real `.env` file. It is ignored by Git.

## Installation

Install backend dependencies:

```bash
cd backend
npm install
```

Install frontend dependencies:

```bash
cd ../frontend
npm install
```

## Running Locally

Start the backend:

```bash
cd backend
npm run dev
```

Start the frontend in another terminal:

```bash
cd frontend
npm run dev
```

The backend runs on:

```text
http://localhost:5000
```

The frontend runs on the Vite dev server, usually:

```text
http://localhost:5173
```

The frontend proxies `/api` requests to `http://localhost:5000`.

## Available Scripts

Backend:

| Script | Description |
| --- | --- |
| `npm run dev` | Runs TypeScript watch mode and nodemon on compiled server |
| `npm run build` | Compiles TypeScript to `dist/` |
| `npm start` | Runs compiled backend from `dist/server.js` |

Frontend:

| Script | Description |
| --- | --- |
| `npm run dev` | Starts Vite development server |
| `npm run build` | Type-checks and builds frontend |
| `npm run preview` | Serves the production build locally |

## Build

Build backend:

```bash
cd backend
npm run build
```

Build frontend:

```bash
cd frontend
npm run build
```

## Notes

- Multiplayer rooms are stored in memory while the server is running.
- Completed multiplayer matches are saved permanently in MongoDB.
- Solo results are saved only for logged-in users.
- The real-time race feature expects the backend Socket.IO server to be available on port `5000`.
- In production, configure proper frontend/backend URLs and CORS settings.
