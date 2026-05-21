# Pixel Perfect Typing

A full-stack typing practice and multiplayer race application built with React, TypeScript, Express, MongoDB, and Socket.IO.

## Project Structure

- `frontend/` - React + Vite client
- `backend/` - Express + TypeScript API and Socket.IO server

## Setup

Install dependencies in both apps:

```bash
cd backend
npm install

cd ../frontend
npm install
```

Create `backend/.env` from `backend/.env.example`:

```bash
MONGO_URI=your_mongodb_connection_string
PORT=5000
JWT_SECRET=your_jwt_secret
```

## Run Locally

Backend:

```bash
cd backend
npm run dev
```

Frontend:

```bash
cd frontend
npm run dev
```

## Build

```bash
cd backend
npm run build

cd ../frontend
npm run build
```
