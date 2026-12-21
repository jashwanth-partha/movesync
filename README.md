# 🌿 MoveSync

### Play. Explore. Create.

MoveSync is an interactive, browser-based entertainment experience built around a living 3D world, playful activities, creative exploration, and AI-powered character interactions.

Rather than being a collection of disconnected mini-apps, MoveSync brings its experiences together in one interactive environment.

EXPLORE MOVESYNC: https://movesync-five.vercel.app
---

## ✨ Features

### 🌍 Living World
- Explore an interactive 3D environment.
- Interact with objects and environmental elements.
- Meet and play with three characters: Piku, Tiku, and Miku.
- Experience different environments and visual themes.

### 🎮 Arcade
- Play independent interactive games.
- Discover puzzle-based and casual entertainment experiences.
- Enjoy replayable activities.

### 🖐️ Hand Interaction
- Optional camera-based hand tracking.
- Interact with supported experiences using hand gestures.
- Powered by MediaPipe Tasks Vision.

### 🎨 Creative Studio
- Explore a creative interactive workspace.
- Customize and experiment with visual elements.

### 🤖 AI Companion
- Chat with Piku, Tiku, and Miku.
- Each character has its own personality and conversational context.
- Powered by Groq and a server-side Node.js API.
- Conversation history is maintained locally in the browser.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React 19 | User interface |
| Vite 8 | Development and build tooling |
| JavaScript | Application logic |
| Three.js | 3D environments and interactions |
| MediaPipe Tasks Vision | Hand tracking |
| Node.js | Companion API backend |
| Groq API | AI-powered conversations |
| CSS | Styling and responsive layouts |
| LocalStorage | Local persistence |

---

## 🏗️ Architecture

MoveSync uses a modular frontend architecture with a separate backend for AI conversations.

```text
                 MoveSync
                     |
          React + Vite Frontend
                     |
       +-------------+-------------+
       |             |             |
   Living World    Arcade     Creative Studio
       |             |             |
       +-------------+-------------+
                     |
               AI Companion
                     |
             Companion Adapter
                     |
             Node.js Backend
                     |
                  Groq API
```

The Groq API key stays on the server. The frontend communicates with the Companion backend through a configured API endpoint.

---

## 🚀 Run Locally

### Prerequisites

- Node.js
- npm
- A Groq API key (only required for live AI Companion chat)

### 1. Clone the repository

```bash
git clone https://github.com/jashwanth-partha/movesync.git
cd movesync
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root:

```env
GROQ_API_KEY=your_groq_api_key
VITE_COMPANION_ENDPOINT=http://127.0.0.1:3001/api/companion/chat
```

**Security:** Never expose `GROQ_API_KEY` through a `VITE_` variable or commit your `.env` file.

### 4. Start the backend

Open a terminal:

```bash
npm run companion:server
```

### 5. Start the frontend

Open another terminal:

```bash
npm run dev
```

Open the local URL displayed by Vite (normally `http://localhost:3000`).

---

## 🧪 Build and Testing

Build the production frontend:

```bash
npm run build
```

Run the existing test suite:

```bash
npm test
```

Preview the production build:

```bash
npm run preview
```

---

## ☁️ Deployment

MoveSync uses separate hosting for its frontend and AI backend.

- **Frontend:** Vercel
- **Backend:** Render
- **AI provider:** Groq

The production frontend communicates with the deployed Companion backend through `VITE_COMPANION_ENDPOINT`.

The Groq API key is configured as a server-side environment variable on the backend host.

---

## 🔒 Privacy and Security

- The Groq API key is kept server-side.
- The frontend never receives the secret API key.
- Camera-based interactions are optional.
- Chat history is maintained locally in the browser.
- Backend requests are validated before being forwarded to the AI provider.

---

## 🌱 Project Vision

MoveSync aims to make everyday screen time more interactive, playful, and creative by bringing together 3D environments, casual games, character interactions, and AI-powered experiences.

It is an exploration of how modern web technologies can work together to create a more engaging browser-based experience.

---

## 👨‍💻 Author

**Jashwanth Partha**

GitHub: [@jashwanth-partha](https://github.com/jashwanth-partha)

---

*Built with curiosity, creativity, and a little help from Piku, Tiku, and Miku. 🌿*
