---
name: React UI Solution Assistant
description: Standard setups, hooks usage, styling conventions, component architecture, and state management for the Multi-Agent Coach React frontend.
---

# Skill: React UI Development

## Objective
Develop premium, highly responsive user interfaces utilizing React 19, Vite, and Tailwind CSS v3.

## Component Architecture

```
src/
├── App.tsx                          # Root: auth, session, chat orchestration
├── hooks/
│   └── useAgentPolling.ts           # SSE-style polling, phase sync, isRunning state
├── services/
│   └── api.ts                       # All HTTP calls to the Express backend
├── components/
│   ├── auth/
│   │   └── AuthScreen.tsx           # Login / register form
│   ├── layout/
│   │   ├── Header.tsx               # Language toggle, learning mode, admin controls
│   │   ├── PhaseProgressBar.tsx     # Visual phase pipeline indicator
│   │   ├── AgentSidebar.tsx         # Workspace settings, recommendations inbox
│   │   └── ConversationSidebar.tsx  # Session list and switcher
│   ├── chat/
│   │   ├── ChatMessage.tsx          # Standard / Socratic response bubbles
│   │   ├── ChatInputForm.tsx        # Prompt + image input
│   │   ├── ActionApproval.tsx       # File diff viewer + approve/reject
│   │   ├── PhaseTransitionApproval.tsx  # Spec editor + phase approval card
│   │   ├── AgentRunSummaryCard.tsx  # Collapsible agent execution summary
│   │   └── CompactActivity.tsx      # Live streaming activity items
│   └── dashboard/
│       └── TelemetryDashboard.tsx   # Admin telemetry panel
```

## Core Guidelines

### 1. React 19 Hooks
- Use `useState`, `useEffect`, `useRef` following lifecycle rules.
- Avoid memory leaks: always return cleanup functions from `useEffect` (e.g. `clearInterval`).
- Keep local state in components; lift only what must be shared to `App.tsx`.

### 2. Polling Pattern (`useAgentPolling`)
- Polls `GET /events` every 1 second via `setInterval`.
- On `finish_success` or `finish_error`: sets `isRunning = false`, clears `activeAgent`, and re-fetches `/state` to sync `currentPhase`.
- Uses `appendNewEvents` to remove completed `agent_activity_*` items when `agent_run_summary` arrives, keeping the chat clean.

### 3. Phase Approval Pattern
`PhaseTransitionApproval` handles the ANALYST → DEVELOPER approval:
- **Pending**: Shows spec editor (editable `<textarea>`) + Approve / Reject buttons.
- **After decision**: Shows approval status banner + the spec in a collapsed read-only `<pre>` block. Content must **never disappear** after approval.
- Calls `api.approveAction(actionId, approved, editedSpec)` → `POST /approve`.

### 4. Log Type Routing (in `App.tsx`)
The chat renders different components per event type:

| `log.type` | Component |
|------------|-----------|
| `require_confirmation_phase` | `PhaseTransitionApproval` |
| `require_confirmation*` | `ActionApproval` |
| `agent_run_summary` | `AgentRunSummaryCard` |
| `agent_activity_*` or `info` | `CompactActivity` |
| everything else | `ChatMessage` |

### 5. Tailwind CSS Styling
- Glassmorphism: `backdrop-blur-md`, `bg-*/opacity`, `border border-white/5`.
- Dark theme base: `bg-[#0B0F19]`, `text-gray-100`.
- Use `animate-fade-in`, `animate-pulse`, `transition-all` for micro-animations.
- Approval banners: emerald for success (`bg-emerald-500/10`), rose for rejection (`bg-rose-500/10`).

### 6. Vite Tooling
- HMR is active during `npm run dev`; frontend changes are reflected instantly.
- Backend TypeScript changes require the `npm run server` process to reload (tsx watch mode).

### 7. Session History Loading
When switching sessions in `ConversationSidebar`, call:
```typescript
const history = await api.fetchSessionHistory(sessionId);
setLogs(history);
```
History is reconstructed server-side from `agent_runs` + `agent_events` tables.
