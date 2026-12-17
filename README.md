# Real-Time Chat App

A React + Vite frontend and Node.js/Express backend, adapted directly from the original SimpleChat `chatfrontend` and `chatapi` repositories. MongoDB stores users and messages; native WebSockets deliver live text and file messages.

## What's changed

- MongoDB must connect successfully before the HTTP/WebSocket server starts.
- The frontend takes its backend HTTP URL from `VITE_API_URL` and derives the WebSocket URL.
- Files are written and messages persisted before broadcasting the same saved message to both users. The frontend merges incoming messages with fetched history by database ID, including the sender's messages.

## Run locally

1. Install Node.js 22 (or another supported Node LTS) and start MongoDB locally or use Atlas.
2. In `backend/`, copy `.env.example` to `.env`, set a valid `MONGO_URL` and a long random `JWT_SECRET`, then run `npm install` and `npm start`.
3. In `frontend/`, copy `.env.example` to `.env`, then run `npm ci` and `npm run dev`.
4. Open the Vite URL and use two independent browser profiles to register/log in and exchange messages and files.

## Deploy

- Render: root directory `backend`, build command `npm install`, start command `npm start`. Configure `MONGO_URL`, `JWT_SECRET`, and `CLIENT_URL` (the exact frontend origin, no trailing slash). Render supplies `PORT`.
- Netlify: base directory `frontend`, build command `npm run build`, publish directory `dist`. Set `VITE_API_URL` to the deployed Render HTTPS origin and rebuild.
- Environment secrets and actual uploaded files do not belong in Git. This version still stores attachments on the backend filesystem; hosting with an ephemeral filesystem may lose them on redeployment.
- Existing cross-site cookie authentication is preserved. Browser third-party-cookie restrictions may affect cross-origin sessions.

## Regression checks

Run `node --test backend/chatLifecycle.test.js frontend/src/messageState.test.js` from the repository root. To verify end to end, send a file from account A to account B without refreshing either tab; it should appear once on both sides, be downloadable, and still appear after a refresh.
