# PokeProject

A simple full-stack TypeScript project with a React frontend and an Express backend.

## Prerequisites

- Node.js 18+
- pnpm, npm, or yarn (examples use `npm`)

## Getting Started

### 1. Install dependencies

```bash
npm install --prefix server
npm install --prefix client
```

### 2. Start the backend

```bash
npm run dev --prefix server
```

The backend will start on <http://localhost:4000>.

### 3. Start the frontend

In a new terminal:

```bash
npm run dev --prefix client
```

The React app will open on <http://localhost:3000> and display the message fetched from the API.

### Build for production

```bash
npm run build --prefix server
npm run build --prefix client
```

---

Enjoy!
