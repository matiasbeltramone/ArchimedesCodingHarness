# Execution Context: Multi-Agent Coach in TypeScript

This file defines the architecture and flow of the Multi-Agent Coach completely migrated to TypeScript using the official `@google/adk` SDK.

## Backend Structure (TypeScript)

The backend is modularized under the `backend/` directory, initiated by [multi_agent.ts](file:///Users/nicolas/Code/gemma_sdk_ag/multi_agent.ts):
* **[backend/events.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/events.ts)**: Houses updates event logging queues, live execution tracking, and action pending confirmation resolvers.
* **[backend/llm.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/llm.ts)**: Declares custom local LM Studio overrides utilizing the `Gemini` base class.
* **[backend/tools.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/tools.ts)**: Declares custom `FunctionTool` actions for file modifications, testing, and commands.
* **[backend/agents.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/agents.ts)**: Configures instructions, injected context (dev/user skills), and instantiates the multi-agent team.
* **[backend/server.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/server.ts)**: Implements Express server routing, interactive state management, admin telemetry, and active phase execution.
* **[backend/src/utils/llm-runner.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/src/utils/llm-runner.ts)**: Manages model streaming orchestration, agent step telemetry, and loop threshold limits.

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

### 3. Compilation Validation Loop
The `AgentDeveloper` is configured to run code compilation checks via `ejecutarComandoWorkspace`. If a compilation check (like `npm run build` or `npx tsc`) fails, the agent parses the error logs, makes targeted code corrections, and recompiles in a loop until the workspace builds successfully.

---

## Frontend Structure (React + TypeScript)

The frontend is built on **React + TypeScript + Vite** using **Tailwind CSS v3** for a modern, clean, and premium UI.
* **Main Component**: [src/App.tsx](file:///Users/nicolas/Code/gemma_sdk_ag/src/App.tsx)
* **Global Styles**: [src/index.css](file:///Users/nicolas/Code/gemma_sdk_ag/src/index.css) utilizing glassmorphism and radial gradients.
* **Action Approval Panel**: [src/components/chat/ActionApproval.tsx](file:///Users/nicolas/Code/gemma_sdk_ag/src/components/chat/ActionApproval.tsx)
  * Implements `DiffViewer` to render proposed writes using Git-style coloration: green for additions (`+`), red for deletions (`-`), and deep slate/indigo for chunk headers (`@@`), alongside summaries of modified lines.
* **Telemetry & Admin Dashboard**: Contains interfaces for real-time tracking of agent execution, session history, and admin-only monitoring controls.
