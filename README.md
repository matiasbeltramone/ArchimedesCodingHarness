# Multi-Agent Coach — React + TypeScript + Vite + Tailwind

An interactive, premium dashboard for managing a collaborative multi-agent development workflow powered by **@google/adk** and **Gemma 4** running locally via **LM Studio**.

---

## 🏗️ Architecture

```
Vite React Frontend  <--HTTP/Events-->  Express TypeScript Server
                                              |
                              ┌───────────────┼───────────────┐
                         @google/adk      PostgreSQL       LM Studio
                         LlmAgents        (sessions,       (Gemma 4 /
                         + Tools          agent_runs,      local LLM)
                                          events,
                                          feedback)
```

| Layer       | Technology                                                    |
|-------------|---------------------------------------------------------------|
| Frontend    | React 19, TypeScript, Vite, Tailwind CSS v3                   |
| Backend     | Node.js, TypeScript, Express, `@google/adk`                   |
| LLM Runtime | LM Studio (local server, port 1234) + `LocalGeminiLlm` wrapper |
| Database    | PostgreSQL (sessions, agent runs, events, feedback, settings) |
| Auth        | JWT + bcrypt via `AuthService`                                |

### Key Backend Files

| File | Purpose |
|------|---------|
| `multi_agent.ts` | Application entrypoint |
| `backend/server.ts` | Express routes, middleware, phase orchestration |
| `backend/agents.ts` | Agent definitions and skill injection |
| `backend/llm.ts` | `LocalGeminiLlm` wrapper overriding LM Studio endpoint |
| `backend/tools.ts` | `FunctionTool` definitions (read/write/delete/execute) |
| `backend/db.ts` | PostgreSQL schema, queries, telemetry, settings |
| `backend/events.ts` | In-memory event queue, run tracking, activity recording |
| `backend/src/orchestrator/phase.runner.ts` | Phase lifecycle handlers (COACH → ANALYST → DEVELOPER → …) |
| `backend/src/utils/llm-runner.ts` | Agent streaming, telemetry, loop detection, turn limits |
| `backend/src/services/session.service.ts` | Session CRUD, phase transitions, workspace caching |
| `backend/src/services/auth.service.ts` | User registration, login, JWT signing |

---

## ✨ Key Features

### Multi-Phase Agent Pipeline
The system executes a structured pipeline of specialized agents:

1. **COACH** — Scans the workspace, detects file changes (SHA-256 hash diff), and generates a structured architectural analysis. Results are cached to avoid redundant work.
2. **ANALYST** — Drafts a detailed technical specification from user requirements. The user reviews, edits inline, and approves the plan before development begins.
3. **DEVELOPER** — Implements changes precisely, runs compilation checks (`npx tsc --noEmit` / `npm run build`), and iterates until the workspace builds successfully.
4. **VALIDATOR** — Validates the implementation and runs workspace tests.
5. **RELEASE** — Computes semantic version increments, updates `package.json`, and maintains `CHANGELOG.md`.

### Interactive Approval Flows
- **File Write Approval**: `escribirArchivoWorkspace` renders a Git-style unified diff (green additions, red deletions) per file before committing any change.
- **Phase Transition Approval**: Before handoff from ANALYST to DEVELOPER, the full technical specification is shown for inline editing and approval. After decision, the spec remains visible in chat alongside the status banner.
- **Command Execution Approval**: All `ejecutarComandoWorkspace` calls require explicit confirmation.

### Conversation Persistence & Session Switching
- Each development cycle is stored as a session in PostgreSQL.
- The sidebar lists all sessions; clicking one restores the full chat history (reconstructed from `agent_runs` + `agent_events` tables).

### Real-time Activity Feed
- **CompactActivity** strip streams agent thoughts, file reads, edits, and tool calls live.
- On agent completion, activity items are collapsed into a **AgentRunSummaryCard** to keep the chat clean.

### Telemetry & Admin Dashboard
- Admin-only panel showing execution runs, turn counts, reasoning traces, tool payloads, and user session listings.
- Settings panel for changing the active LLM model and toggling external grounding at runtime.

### Learning Mode (Socratic)
- `AgentCoach` appends actionable improvement insights as structured JSON at the end of workspace analyses.
- Insights are surfaced in the **Recommendations Inbox** sidebar widget.
- `AgentSocrates` triggers a Socratic reflection moment after each cycle.
- Admin-managed **Well-Lit Paths** provide additional grounding context to learning agents.

### Safety & Reliability
- **Response Accumulation**: Agent text is properly concatenated across streaming chunks (no longer overwritten by the last chunk only).
- **Empty Response Fallback**: If an agent completes a tool-only run without emitting text, a concise completion summary is auto-generated so the chat never shows a blank message.
- **Loop Detection**: Detects repeating tool call patterns (lengths 1–3) and per-agent turn limits (15 / 30 / 60).
- **Phase Indicator Sync**: After `finish_success`, the frontend re-fetches `/state` to keep the phase progress bar in sync with the backend.

---

## ⚙️ Prerequisites & Installation

### 1. LM Studio Setup
1. Download and open **LM Studio**.
2. Load **Gemma 4** or a compatible instruct-tuned model.
3. Start the **Local Server** on port `1234` with **CORS enabled**.

### 2. PostgreSQL
Configure credentials via environment variables or defaults in `backend/db.ts`:

```bash
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=multi_agent_coach
```

### 3. Install Dependencies
```bash
npm install
```

---

## 🚀 Running the Project

### Run Everything Together (Recommended)
```bash
npm run dev:all
```
Starts both the Express backend (`http://localhost:8080`) and the Vite frontend (`http://localhost:5173`).

### Run Separately
```bash
# Backend only
npm run server

# Frontend only
npm run dev
```

---

## 🧠 Dynamic Skills System

Agent capabilities are augmented at runtime by loading `SKILL.md` files from `skills/`.

### Development Skills (`skills/dev/`)
| Skill | Purpose |
|-------|---------|
| `adk-typescript` | `LlmAgent`, `FunctionTool`, `InMemoryRunner`, `LLMRegistry` patterns |
| `core-stack` | Express, React 19, Zod, CORS, Dotenv conventions |
| `gitflow-orchestrator` | Branch management, conventional commits, PR templates |
| `multi-agent-coach` | Operational guide for running and validating this workspace |

> **Note:** The `skills/dev/` directory is **not bundled** with this repository. `loadDevSkills()` reads it only if it exists, so the entries above are illustrative templates — create `skills/dev/<name>/SKILL.md` to enable them. Only the `skills/user/` skills below ship with the repo.

### User/Solution Skills (`skills/user/`)
| Skill | Purpose |
|-------|---------|
| `express-api` | REST API routing, middleware, error handling |
| `react-ui` | React hooks, Tailwind styling, Vite tooling |
| `zod-schemas` | Schema validation for tools and API payloads |
| `python-solution` | Python-specific engineering guidance |

---

## 📖 Operational Guide

For the full architectural blueprint, LM Studio setup, and skill authoring instructions, see [context.md](./context.md).
