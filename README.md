# Datify: Quest Connect

> **Transforming the "Swipe" into a Story.**  
> A quest-driven dating app built on the **Dark Glamour** aesthetic, where users unlock chats by completing shared experiences instead of endless swiping.

---

## ✨ Key Features

- **Dark Glamour Design System**: Deep burgundy (`#0d0008`) palette, glassmorphism, Playfair Display typography, and smooth Framer Motion animations.
- **3-Step Onboarding (The Initiation)**: Personal details & avatar setup → 5-question psychometric Vibe Quiz → cinematic Vibe Type revelation.
- **Daily Matches (The Sanctuary)**: Curated feed of the top 5 most compatible matches each day, scored by vibe compatibility and shared interests.
- **Quest-Gated Connections**: Chats unlock only after both users complete a shared **Music Quest** or **Mini Game** in the real-time Quest Room.
- **Chat Sanctuary**: High-contrast messaging with integrated **Replay** capabilities to launch new quests directly from within a chat.
- **Account Management**: Settings dashboard for notification preferences, profile privacy, logout, and account recovery/deletion.

---

## 🛠️ Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **Styling & UI**: Tailwind CSS, Framer Motion, Radix UI / shadcn/ui, Lucide React, Sonner
- **Backend**: Firebase (Authentication & Cloud Firestore)
- **Testing**: Vitest & Testing Library
- **Deployment**: Vercel

---

## 🚀 Getting Started

1. **Clone the repository**
   ```bash
   git clone https://github.com/PratikParihar24/datify-quest-connect.git
   cd datify-quest-connect
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**  
   Create a `.env` file in the project root with your Firebase configuration (`apiKey`, `authDomain`, `projectId`, etc.).

4. **Run the development server**
   ```bash
   npm run dev
   ```

---

## 📂 Project Structure

- `src/contexts/AuthContext.tsx` — Firebase Auth & Firestore `userProfile` sync, gating access via `setupComplete` and `vibeComplete`.
- `src/lib/firebase.ts` — Firebase Auth and Firestore initialization.
- `src/pages/Setup.tsx`, `VibeTest.tsx`, `VibeResult.tsx` — 3-step onboarding flow.
- `src/pages/Home.tsx` & `ProfileDetail.tsx` — Daily Sanctuary feed and quest initiation.
- `src/pages/Quests.tsx` & `QuestRoom.tsx` — Pending/active quests and multiplayer Music & Mini Game rounds.
- `src/pages/ChatInbox.tsx` & `ChatRoom.tsx` — Quest-gated messaging and quest replay.
- `src/pages/Settings.tsx` & `RecoverAccount.tsx` — Account preferences and recovery.

---

Developed by **Pratik Parihar**
