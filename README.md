# Real-Time Chat App

A full-stack messaging application built with React, Node.js, Express, MongoDB and WebSockets. Users can exchange direct messages and file attachments in real time, view online contacts and access conversation history stored in MongoDB.

**[Live demo](https://ayush-real-time-chat.onrender.com/)**

## Features

- Real-time, one-to-one messaging over persistent WebSocket connections.
- Real-time file sharing with downloadable attachments.
- User registration and login using JWT-based authentication and bcrypt password hashing.
- Online/offline presence and contact discovery.
- Persistent conversation history backed by MongoDB.
- Message deduplication using database-generated identifiers.
- Database-aware server startup and environment-based configuration.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, JavaScript, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Real-time communication | WebSocket, ws |
| Database | MongoDB, Mongoose |
| HTTP communication | REST APIs, Axios |
| Authentication | JWT, bcryptjs, HTTP-only cookies |
| Hosting | Render, MongoDB Atlas |

## System architecture

```text
React clients ── HTTPS / WSS ── Render web service
                                ├── React frontend (static build)
                                ├── Express REST API
                                ├── WebSocket server
                                ├── Local file storage
                                └── MongoDB Atlas
```

REST endpoints handle authentication, contact discovery and conversation history. WebSockets maintain persistent connections for message delivery and presence updates.

When a message is sent, the server saves any attachment to its local storage and stores the message in MongoDB before broadcasting it to the connected sender and recipient. Clients merge incoming messages with conversation history using the unique message ID to avoid displaying duplicates.

## Repository structure

```text
real-time-chat/
├── backend/
│   ├── models/          # User and message schemas
│   ├── index.js         # HTTP and WebSocket server
│   ├── chatLifecycle.js # Server startup and message broadcasting
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── src/             # React components, configuration and message state
│   ├── package.json
│   └── .env.example
└── README.md
```

## Getting started

### Prerequisites

- Node.js 22 or a supported LTS release
- npm
- MongoDB instance or MongoDB Atlas cluster

Clone the repository:

```bash
git clone https://github.com/AyushK-101/real-time-chat.git
cd real-time-chat
```

### Backend

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example` as a template:

```dotenv
MONGO_URL=mongodb://127.0.0.1:27017/simplechat
JWT_SECRET=your-long-random-secret
CLIENT_URL=http://localhost:5173
PORT=4040
```

If you use MongoDB Atlas instead of a local database, set `MONGO_URL` to your Atlas connection string (including the database name), and allow your current IP address in Atlas Network Access. Keep your database credentials and JWT secret private.

```bash
npm start
```

### Frontend

In a separate terminal, start from the repository root and navigate to the frontend directory:

```bash
cd frontend
npm install
```

Optionally create a `.env` file to override the default local backend URL:

```dotenv
VITE_API_URL=http://localhost:4040
```

```bash
npm run dev
```

Open http://localhost:5173. Use two separate browser profiles to register users and test real-time messaging.

## Testing

Run the automated regression tests from the repository root:

```bash
node --test backend/chatLifecycle.test.js frontend/src/messageState.test.js
```

The tests cover database startup ordering, message broadcasting and client-side message state reconciliation.

## Deployment

The application is hosted on a single Render web service that runs the React frontend, Express API and WebSocket server, with MongoDB Atlas as its database. The frontend build is served by Express and automatically connects to the same HTTPS origin and secure WebSocket endpoint.

Create a Node web service on Render connected to the `master` branch:

| Setting | Value |
| --- | --- |
| Runtime | Node.js |
| Root directory | Leave blank (repository root) |
| Build command | `npm --prefix backend install && npm --prefix frontend install --include=dev && npm --prefix frontend run build` |
| Start command | `npm --prefix backend start` |
| Health check path | `/test` |

Set the following environment variables in Render:

- `MONGO_URL`: your MongoDB Atlas connection string, including a database name.
- `JWT_SECRET`: a long, randomly generated secret.
- `NODE_VERSION`: `22` (recommended).

Allow the Render service's outbound IP ranges in your Atlas Network Access settings. Render automatically supplies `PORT`. Leave `CLIENT_URL` and `VITE_API_URL` unset for a same-origin deployment. Do not commit secrets.

After deployment, open the public Render URL to use the chat app. The `/test` endpoint provides a basic server health check; startup waits for the initial MongoDB connection.

## Current limitations

- Uploaded files may become unavailable when the server restarts or the app is redeployed. Text messages remain saved in MongoDB Atlas.
- On Render’s free plan, the app may take a little longer to open after a period of inactivity.
- This is a demonstration application, not an end-to-end encrypted messaging service. Avoid sharing sensitive messages or files.

