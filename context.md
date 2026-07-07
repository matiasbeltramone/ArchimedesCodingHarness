# Execution Context: Multi-Agent Coach in TypeScript

This file defines the architecture, flow, and operational guide of the Multi-Agent Coach completely migrated to TypeScript using the official `@google/adk` SDK.

---

## 🏗️ Architecture Overview

The system is structured as an interactive React + Vite dashboard on the frontend, with a TypeScript Express server managing the multi-agent orchestration on the backend via the `@google/adk` SDK.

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

// Map models and override API base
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

---

## 🛠️ Backend Structure (TypeScript)

The backend is modularized under the `backend/` directory, initiated by [multi_agent.ts](file:///Users/nicolas/Code/gemma_sdk_ag/multi_agent.ts):
* **[backend/events.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/events.ts)**: Houses updates event logging queues, live execution tracking, and action pending confirmation resolvers.
* **[backend/llm.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/llm.ts)**: Declares custom local LM Studio overrides utilizing the `Gemini` base class.
* **[backend/tools.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/tools.ts)**: Declares custom `FunctionTool` actions for file modifications, testing, and commands (e.g., `escribirArchivoWorkspace`, `leerArchivoWorkspace`).
* **[backend/agents.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/agents.ts)**: Configures instructions, injected context (dev/user skills), and instantiates the multi-agent team.
* **[backend/server.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/server.ts)**: Implements Express server routing, interactive state management, admin telemetry, and active phase execution.
* **[backend/db.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/db.ts)**: Configures PostgreSQL database tables (users, sessions, agent runs, events) supporting multi-tenant storage and admin query actions.
* **[backend/src/utils/llm-runner.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/src/utils/llm-runner.ts)**: Manages model streaming orchestration, agent step telemetry, and loop threshold limits.
* **[backend/src/services/auth.service.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/src/services/auth.service.ts)**: Handles user registration, cryptographically hashed passwords (bcrypt), and JWT token signing.
* **[backend/src/services/session.service.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/src/services/session.service.ts)**: Stores workspace paths, active phases, and file caches for each conversation session.

### 1. Agent Definitions
It uses the `LlmAgent` class from `@google/adk` to instantiate:
* **`AgentCoach`**: Evaluates workspace repository, packages, dependencies, and code structure before feature analysis to align subsequent agents.
* **`AgentGitFlowManager`**: Prepares the development branch (ensuring it is off `development`), structures conventional commit messages, and handles merges/releases.
* **`AgentAnalyst`**: Analyzes user requirements, designs a detailed technical specification plan clearly listing targeted files, and prepares developer goals.
* **`AgentDeveloper`**: Writes/modifies code files in the active workspace. Automatically runs compilation checks (`npx tsc --noEmit` or `npm run build`), evaluates dependencies, and loops to fix build errors until compile succeeds.
* **`AgentCodeReviewer`**: Audits and reviews implementation quality, executing linter workflows.
* **`AgentValidator`**: Validates the implementation and executes workspace tests/commands.
* **`AgentReleaseManager`**: Computes semantic versioning increments, updates metadata (`package.json`), and maintains the solution's `CHANGELOG.md`.
* **`AgentSocrates`**: Triggers Socratic questioning and explains complex software engineering concepts relevant to the active context during the development lifecycle when Learning Mode is activated.

### 2. Tools Definition
Custom tools are defined using the `FunctionTool` class from `@google/adk/tools` with type validation through `zod` schemas:
* `escribirArchivoWorkspace` (writes/updates files in the workspace; requests approval with a unified diff)
* `leerArchivoWorkspace` (reads files in the workspace)
* `borrarArchivoWorkspace` (deletes files from the workspace with approval)
* `ejecutarComandoWorkspace` (executes terminal commands in the workspace root with approval)
* `ejecutarPruebasPytest` (validates workspace tests)

### 3. Compilation Validation & Infinite Loop Detection
* **Compilation Loop**: `AgentDeveloper` is configured to run code compilation checks. If a check fails, the agent parses the logs, makes corrections, and recompiles until the workspace builds successfully.
* **Loop Prevention**: `llm-runner.ts` features loop detection checking for three consecutive identical tool calls or repeating cycles (lengths 2 and 3) to abort runs and avoid infinite resource usage.

---

## 🛠️ Dynamic Skills System

The agent capabilities are augmented at runtime by reading files named `SKILL.md` inside subdirectories of `skills/`.

### 1. Development Skills (`skills/dev/`)
Global rules governing developer flows and workspace environments.
* `/skills/dev/adk-typescript`
* `/skills/dev/core-stack`
* `/skills/dev/gitflow-orchestrator`
* `/skills/dev/multi-agent-coach`

### 2. User/Solution Skills (`skills/user/`)
Domain-specific engineering concepts and codebase structures.
* `/skills/user/express-api`
* `/skills/user/react-ui`
* `/skills/user/zod-schemas`
* `/skills/user/python-solution`

---

## 💻 Frontend Structure (React + TypeScript)

The frontend is built on **React + TypeScript + Vite** using **Tailwind CSS v3** for a modern, clean, and premium UI.
* **Main Component**: [src/App.tsx](file:///Users/nicolas/Code/gemma_sdk_ag/src/App.tsx)
* **Global Styles**: [src/index.css](file:///Users/nicolas/Code/gemma_sdk_ag/src/index.css) utilizing glassmorphism and radial gradients.
* **Action Approval Panel**: [src/components/chat/ActionApproval.tsx](file:///Users/nicolas/Code/gemma_sdk_ag/src/components/chat/ActionApproval.tsx)
  * Implements `DiffViewer` to render proposed writes using Git-style coloration: green for additions (`+`), red for deletions (`-`), and deep slate/indigo for chunk headers (`@@`), alongside summaries of modified lines.
* **Telemetry & Admin Dashboard**: Contains interfaces for real-time tracking of agent execution, session history, user role management, and admin-only monitoring controls.
