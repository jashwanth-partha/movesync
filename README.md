# MoveSync

MoveSync is a browser-based entertainment experience with an interactive Living
World, arcade games, optional hand-controlled activities, a Creative Studio,
and character-led Companion chat.

## Run locally

Install dependencies with `npm install`. To enable live Companion chat, set
`GROQ_API_KEY` in the root `.env` file and configure the public, non-secret
frontend endpoint:

```env
GROQ_API_KEY=your-server-side-key
VITE_COMPANION_ENDPOINT=http://127.0.0.1:3001/api/companion/chat
```

Never use a `VITE_` variable for the API key. Start the backend and frontend in
separate terminals:

```cmd
npm run companion:server
npm run dev
```

The backend reads `.env` server-side and calls Groq. The frontend sends chat
messages only to the configured backend. If the endpoint or key is unavailable,
live chat reports an error instead of returning a simulated answer.

Build the frontend with `npm run build`; run the existing tests with `npm test`.
