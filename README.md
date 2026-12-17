# Real-Time Chat App

A full-stack messaging application built with React, Node.js, Express, MongoDB and WebSockets. Users can exchange private messages and file attachments in real time, view online contacts and access persistent conversation history.

**[Live demo](https://chic-flan-5f1b0e.netlify.app/)** — currently hosted on the earlier deployment of the application.

## Features

- Real-time, one-to-one messaging over persistent WebSocket connections.
- File sharing with live delivery to both sender and recipient.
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
| Authentication | JWT, bcrypt, HTTP cookies |
| Hosting | Netlify, Render, MongoDB Atlas |

## System architecture

```text
React client A ──┐
                 ├── HTTP / WebSocket ── Node.js + Express ── MongoDB
React client B ──┘                              │
                                                └── File storage
```

REST endpoints handle authentication, contact discovery and conversation history. WebSockets maintain persistent connections for message delivery and presence updates.

When a message is sent, the server saves any attachment and persists the message in MongoDB before broadcasting it to both participants. Clients merge incoming messages with existing conversation history using the unique message ID, preventing duplicate entries and preserving live updates.

## Repository structure

```text
real-time-chat/
├── backend/
│   ├── models/          # User and message schemas
│   ├── index.js         # HTTP and WebSocket server
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── src/             # React components and client logic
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

```bash
npm start
```

### Frontend

In a separate terminal, navigate to the frontend directory:

```bash
cd frontend
npm ci
```

Create a `.env` file:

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

| Setting | Backend (Render) | Frontend (Netlify) |
| --- | --- | --- |
| Root/base directory | backend | frontend |
| Build command | npm install | npm run build |
| Start command | npm start | — |
| Publish directory | — | dist |

Configure `MONGO_URL`, `JWT_SECRET` and `CLIENT_URL` on Render. Set `VITE_API_URL` on Netlify to the backend HTTPS URL. Never commit environment secrets.

## Current limitations

Attachments use server-side filesystem storage; deployments with ephemeral disks may lose files on restart or redeployment. Cross-origin authentication depends on browser cookie policies.

