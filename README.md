# 🎬 CineCritique — MongoDB Edition

Full-stack movie review website. Same UI as the original, powered by **MongoDB + Node.js/Express** instead of localStorage.

---

## 📁 Project Structure

```
cinecritique-mongodb/
│
├── server.js              ← Express backend + MongoDB logic
├── package.json
│
└── public/                ← All frontend files (served by Express)
    ├── index.html         ← Main app page (was project.html)
    ├── login.html         ← Login / Register page
    ├── script.js          ← Frontend logic (API-powered)
    ├── style.css          ← Main styles
    └── login.css          ← Login page styles
```

---

## ⚙️ Setup & Run

### 1. Install MongoDB
- Download from: https://www.mongodb.com/try/download/community
- Make sure the MongoDB service is **running** on `localhost:27017`

### 2. Install Node.js
- Download from: https://nodejs.org (LTS version)

### 3. Install dependencies
Open a terminal in the `cinecritique-mongodb/` folder and run:
```bash
npm install
```

### 4. Start the server
```bash
npm start
```

Or for auto-restart on file changes (development):
```bash
npm run dev
```

### 5. Open the app
Go to: **http://localhost:3000/login.html**

---

## 🔑 How it works

| Feature | How |
|---|---|
| **Register / Login** | Passwords hashed with bcrypt, JWT token stored in localStorage |
| **Movies** | Seeded automatically into MongoDB on first run |
| **Reviews** | Stored in MongoDB inside each movie document |
| **Vault (Save movies)** | Stored in each user's document in MongoDB |
| **Trending / Top Rated** | Sorted by review count / average rating from DB |
| **Dark Mode** | Saved in localStorage (browser preference) |

---

## 🌐 API Endpoints

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/api/register` | ❌ | Create account |
| POST | `/api/login` | ❌ | Login, returns JWT |
| GET  | `/api/movies` | ❌ | All movies (no reviews) |
| GET  | `/api/movies/:title` | ❌ | Single movie with reviews |
| POST | `/api/movies/:title/reviews` | ✅ | Post a review |
| GET  | `/api/vault` | ✅ | Get user's vault |
| POST | `/api/vault/toggle` | ✅ | Add/remove from vault |

---

## 🛠️ Tech Stack

- **Frontend:** HTML, CSS, Vanilla JavaScript
- **Backend:** Node.js, Express
- **Database:** MongoDB (via Mongoose)
- **Auth:** JWT (jsonwebtoken) + bcryptjs
