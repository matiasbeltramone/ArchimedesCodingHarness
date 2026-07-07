# Premium Multi-Agent Coach (React + TypeScript + Vite + Tailwind)

This is a modern, interactive dashboard to manage and interact with the multi-agent workflow powered by **google-adk** and **Gemma 4**.

---

## 🏗️ Architecture

* **Frontend**: React, TypeScript, Tailwind CSS, Vite.
* **Backend**: Node.js/TypeScript server configured with modular files under `backend/` (`events.ts`, `llm.ts`, `tools.ts`, `agents.ts`, `server.ts`, `db.ts`) and booted from the entrypoint [multi_agent.ts](file:///Users/nicolas/Code/gemma_sdk_ag/multi_agent.ts).
* **Database**: PostgreSQL storing user data, sessions, agent execution logs, and detailed reasoning trace events.
* **Agents**: A collaborative team of specialized agents led by `AgentCoach` (featuring `AgentGitFlowManager`, `AgentAnalyst`, `AgentDeveloper`, `AgentCodeReviewer`, `AgentValidator`, `AgentReleaseManager`, and `AgentSocrates`) working in an interactive stateful lifecycle to resolve requirements, check code quality, version the solution, and handle Git flows.

---

## ✨ Key Features & Updates

1. **Multi-Tenant User Management**: Integrated secure login/register flows (via `AuthService` using JWT tokens and bcrypt password hashes) supporting distinct `user` and `admin` roles.
2. **Interactive Git-Style Diff Viewer**: Proposed code modifications are rendered inside a premium code viewer highlighting additions (green), deletions (red), and boundary headers, alongside line-change counters.
3. **Session Switcher & History**: Users can switch between past development cycles. Chat history displays previous prompts, thoughts, tool invocations, and agent responses persisted directly in PostgreSQL.
4. **Telemetry & Admin Control Panel**: An administrative dashboard for monitoring all agent execution runs, viewing reasoning thoughts and tool payload outputs, managing user roles, and viewing active development instances.
5. **Compilation Verification Loop**: The developer agent automatically compiles code using project scripts (like `npm run build` or `npx tsc --noEmit`) to verify correctness. In case of errors, it enters a correction loop to solve type errors.
6. **Loop Detection & Safety**: Refined backend loop checks in `llm-runner.ts` that automatically catch repeating tool patterns (lengths 1 to 3) or turn limits to halt execution and avoid token drain.
7. **Clean English Source Code**: The entire source code comments, variables, error logs, and API notifications are unified in English.

---

## ⚙️ Prerequisites and Installation

### 1. Install Dependencies
Install the required npm packages:
```bash
npm install
```

### 2. Database Configuration
Ensure a PostgreSQL database is running with the credentials specified in `backend/db.ts` (or override via environment variables `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`).

---

## 🚀 Running the Project

You can run the frontend and backend together or separately:

### Run Everything Together (Recommended)
Start both the agent server backend and the Vite development server with a single command:
```bash
npm run dev:all
```

### Run Separately

1. **Start the Agent Backend Server**:
   ```bash
   npm run server
   ```
   *This starts the Express integration server and local API at `http://localhost:8080`.*

2. **Start the Frontend Development Server**:
   ```bash
   npm run dev
   ```
   *By default, this opens the frontend app at `http://localhost:5173`.*

---

## 📖 Operational Guide
For a comprehensive architectural blueprint, setup instructions for **Gemma 4** via **LM Studio**, and details on adding custom skills, see the [Execution Context: Multi-Agent Coach](file:///Users/nicolas/Code/gemma_sdk_ag/context.md).
