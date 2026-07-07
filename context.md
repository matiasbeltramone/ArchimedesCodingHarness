# Execution Context: Multi-Agent Coach in TypeScript

This file defines the architecture, flow, and operational guide of the Multi-Agent Coach completely migrated to TypeScript using the official `@google/adk` SDK.

---

## 🏗️ Architecture Overview

```mermaid
graph TD
    A[Vite React Frontend Dashboard] <-->|HTTP / Events / SSE| B[Express TypeScript Server]
    B -->|Instantiates| C[@google/adk LlmAgent]
    C -->|Overrides & Registry| D[LocalGeminiLlm Wrapper]
    D -->|REST POST API| E[LM Studio Local Server :1234]
    E -->|Loads / Infers| F[Gemma 4 / LLM]
    B -->|Scans & Injects| G[Skills Directory /skills]
    B <-->|Persistence| H[(PostgreSQL Database)]
```

---

## 🔌 Connection Layer: LM Studio to ADK

The TS SDK relies on the `Gemini` base class, which normally targets the Google GenAI API endpoint. The harness overrides this behavior by registering `LocalGeminiLlm` into the SDK `LLMRegistry`:

```typescript
// backend/llm.ts
import { Gemini, LLMRegistry } from '@google/adk';

process.env.OPENAI_API_BASE = 'http://localhost:1234/v1';
(Gemini as any).supportedModels = [/.*/];

export class LocalGeminiLlm extends Gemini {
  constructor({ model }: { model: string }) {
    super({
      model: model || 'google/gemma-4-e2b',
      apiKey: 'lm-studio'
    });
  }

  override async *generateContentAsync(llmRequest: any, stream?: boolean, abortSignal?: AbortSignal): AsyncGenerator<any, void, any> {
    // 1. Convert Gemini structure/history to OpenAI format
    // 2. Convert Gemini Function Declarations to OpenAI tool schemas
    // 3. Post to LM Studio at http://127.0.0.1:1234/v1/chat/completions
    // 4. Yield converted responses to the InMemoryRunner
  }
}

LLMRegistry.register(LocalGeminiLlm);
```

### Setting up LM Studio
1. Download and open **LM Studio**.
2. Search and load a model equivalent to **Gemma 4** or **Gemma 2 9B/2B IT** (instruct tuned).
3. Start the **Local Server** on port `1234` in LM Studio. Ensure **CORS** is enabled.

The active model can be changed at runtime from the **Admin Settings** panel — no restart required.

---

## 🛠️ Backend Structure (TypeScript)

The backend is modularized under the `backend/` directory, initiated by [multi_agent.ts](file:///Users/nicolas/Code/gemma_sdk_ag/multi_agent.ts):

* **[backend/events.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/events.ts)**: In-memory event queue, live run tracking (activities, thoughts, edits), and `pendingResolvers` map for interactive approval flows.
* **[backend/llm.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/llm.ts)**: Declares custom local LM Studio overrides utilizing the `Gemini` base class. Reads active model from `system_settings` DB table at startup.
* **[backend/tools.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/tools.ts)**: Declares custom `FunctionTool` actions: `escribirArchivoWorkspace` (write with diff approval), `leerArchivoWorkspace` (read), `borrarArchivoWorkspace` (delete with approval), `ejecutarComandoWorkspace` (execute with approval).
* **[backend/agents.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/agents.ts)**: Configures instructions, injected context (dev/user skills), and instantiates the multi-agent team.
* **[backend/server.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/server.ts)**: Implements Express server routing, interactive state management, admin telemetry, phase execution, approval resolution, and Well-Lit Paths CRUD.
* **[backend/db.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/db.ts)**: Configures PostgreSQL tables (users, sessions, agent runs, events, feedback, settings, well_lit_paths) supporting multi-tenant storage and admin query actions.
* **[backend/src/orchestrator/phase.runner.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/src/orchestrator/phase.runner.ts)**: Implements `PhaseHandlers` — one async handler per phase (COACH, ANALYST, DEVELOPER, VALIDATOR, RELEASE). Manages workspace hash caching, approval gates, and learning mode integration.
* **[backend/src/utils/llm-runner.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/src/utils/llm-runner.ts)**: Manages model streaming orchestration, response chunk accumulation, agent step telemetry, turn limits, loop detection, and empty-response fallback generation.
* **[backend/src/services/auth.service.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/src/services/auth.service.ts)**: Handles user registration, cryptographically hashed passwords (bcrypt), and JWT token signing.
* **[backend/src/services/session.service.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/src/services/session.service.ts)**: Stores workspace paths, active phases, workspace context, approved specifications, file cache hashes, and conversation history for each session.

### 1. Agent Definitions
Uses the `LlmAgent` class from `@google/adk`:
* **`AgentCoach`**: Evaluates workspace repository, packages, dependencies, and code structure before feature analysis to align subsequent agents. Results are cached by workspace SHA-256 hash.
* **`AgentGitFlowManager`**: Prepares the development branch (ensuring it is off `development`), structures conventional commit messages, and handles merges/releases.
* **`AgentAnalyst`**: Analyzes user requirements, designs a detailed technical specification plan clearly listing targeted files, and prepares developer goals. Awaits user approval before handoff.
* **`AgentDeveloper`**: Writes/modifies code files in the active workspace. Automatically runs compilation checks (`npx tsc --noEmit` or `npm run build`), evaluates dependencies, and loops to fix build errors until compile succeeds.
* **`AgentCodeReviewer`**: Audits and reviews implementation quality, executing linter workflows.
* **`AgentValidator`**: Validates the implementation and executes workspace tests/commands.
* **`AgentReleaseManager`**: Computes semantic versioning increments, updates metadata (`package.json`), and maintains the solution's `CHANGELOG.md`.
* **`AgentSocrates`**: Triggers Socratic questioning and explains complex software engineering concepts relevant to the active context during the development lifecycle when Learning Mode is activated.

### 2. Tools Definition
Custom tools using the `FunctionTool` class from `@google/adk/tools` with `zod` schema validation:
* `escribirArchivoWorkspace` — writes/updates files; requests approval with a unified diff
* `leerArchivoWorkspace` — reads files in the workspace
* `borrarArchivoWorkspace` — deletes files with approval
* `ejecutarComandoWorkspace` — executes terminal commands with approval
* `ejecutarPruebasPytest` — validates workspace tests

### 3. Phase Pipeline & Approval Gate

```
User prompt
    │
    ▼
COACH ──► analyzes workspace, caches context
    │         │
    │    (cached) ◄─── DB SHA-256 hash match
    ▼
ANALYST ──► drafts technical spec
    │
    ▼  [APPROVAL GATE]
    │  • Emits require_confirmation_phase
    │  • User reviews/edits spec in UI
    │  • POST /approve → pendingResolvers resolve
    │  • Emits final spec as 'response' event
    ▼
DEVELOPER ──► implements, compiles, iterates
    │
    ▼
[Back to COACH for next cycle]
```

### 4. Response Accumulation & Empty Response Fallback
`llm-runner.ts` correctly **concatenates** text chunks across streaming events:
```typescript
finalResponse = finalResponse ? `${finalResponse}\n${chunk}` : chunk;
```
If `finalResponse` is empty after agent completion (tool-only run), a localized summary is generated automatically so the chat never shows a blank message.

### 5. Compilation Validation & Infinite Loop Detection
* **Compilation Loop**: `AgentDeveloper` runs `npx tsc --noEmit` or `npm run build` after each edit batch. Errors trigger correction iterations until the build passes.
* **Loop Prevention**: Detects 3 consecutive identical tool calls, or repeating AB/ABC patterns over 6/9 calls. Turn limits: 15 (COACH/ANALYST), 30 (default), 60 (DEVELOPER).

---

## 🛠️ Dynamic Skills System

Agent capabilities are augmented at runtime by reading files named `SKILL.md` inside subdirectories of `skills/`.

### 1. Development Skills (`skills/dev/`)
Global rules governing developer flows and workspace environments.
* `/skills/dev/adk-typescript` — LlmAgent, FunctionTool, InMemoryRunner, LocalGeminiLlm patterns
* `/skills/dev/core-stack` — Express, React 19, Zod, CORS, Dotenv conventions
* `/skills/dev/gitflow-orchestrator` — Branch management, conventional commits, PR templates
* `/skills/dev/multi-agent-coach` — Full operational guide for this workspace

### 2. User/Solution Skills (`skills/user/`)
Domain-specific engineering concepts and codebase structures.
* `/skills/user/express-api` — REST API routing, middleware, error handling
* `/skills/user/react-ui` — Component architecture, approval flows, polling, Tailwind conventions
* `/skills/user/zod-schemas` — Schema validation patterns
* `/skills/user/python-solution` — Python-specific guidance

---

## 💻 Frontend Structure (React + TypeScript)

Built on **React + TypeScript + Vite** using **Tailwind CSS v3**.

* **Main Component**: [src/App.tsx](file:///Users/nicolas/Code/gemma_sdk_ag/src/App.tsx) — Auth, session management, chat log orchestration, message routing by type.
* **Polling Hook**: [src/hooks/useAgentPolling.ts](file:///Users/nicolas/Code/gemma_sdk_ag/src/hooks/useAgentPolling.ts) — Polls `/events` every 1s. On `finish_success`, re-fetches `/state` to sync `currentPhase`.
* **Global Styles**: [src/index.css](file:///Users/nicolas/Code/gemma_sdk_ag/src/index.css) — Glassmorphism and radial gradients.
* **Phase Approval Panel**: [src/components/chat/PhaseTransitionApproval.tsx](file:///Users/nicolas/Code/gemma_sdk_ag/src/components/chat/PhaseTransitionApproval.tsx)
  * **Pending**: Editable spec textarea + Approve/Reject buttons.
  * **Post-decision**: Status banner + read-only spec card. Content remains visible — never disappears after approval.
* **Action Approval Panel**: [src/components/chat/ActionApproval.tsx](file:///Users/nicolas/Code/gemma_sdk_ag/src/components/chat/ActionApproval.tsx)
  * Renders Git-style unified diffs: green for additions (`+`), red for deletions (`-`), indigo for chunk headers (`@@`).
* **Telemetry & Admin Dashboard**: Admin-only panel for real-time tracking of agent execution, session history, user role management, system settings (LLM model, external grounding), and Well-Lit Paths management.
* **Learning Mode Inbox**: Insights extracted from AgentCoach JSON blocks and surfaced as actionable recommendations in the sidebar.
