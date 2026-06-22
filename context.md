# Execution Context: Multi-Agent Coach in TypeScript

This file defines the architecture and flow of the Multi-Agent Coach completely migrated to TypeScript using the official `@google/adk` SDK.

## Backend Structure (TypeScript)

The backend is modularized under the `backend/` directory, initiated by [multi_agent.ts](file:///Users/nicolas/Code/gemma_sdk_ag/multi_agent.ts):
* **[backend/events.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/events.ts)**: Houses updates event logging queues and action pending confirmation resolvers.
* **[backend/llm.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/llm.ts)**: Declares custom local LM Studio overrides utilizing the `Gemini` base class.
* **[backend/tools.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/tools.ts)**: Declares custom `FunctionTool` actions for file modifications, testing, and commands.
* **[backend/agents.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/agents.ts)**: Configures instructions, injected context, and instantiates the multi-agent team.
* **[backend/server.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/server.ts)**: Implements Express server routing, interactive state management, and active phase execution.

### 1. Agent Definitions
It uses the `LlmAgent` class from `@google/adk` to instantiate:
* **`AgentCoach`**: Evaluates workspace repository, packages, dependencies, and code structure before feature analysis to align subsequent agents.
* **`AgentGitFlowManager`**: Prepares the development branch (ensuring it is off `development`), structures conventional commit messages, and handles merges/releases.
* **`AgentAnalyst`**: Analyzes user requirements and breaks them down into technical specifications.
* **`AgentDeveloper`**: Writes, reads, or modifies code files in the active workspace.
* **`AgentCodeReviewer`**: Audits and reviews implementation quality, executing linter workflows.
* **`AgentValidator`**: Validates the implementation and executes workspace tests/commands.
* **`AgentReleaseManager`**: Computes semantic versioning increments, updates metadata (`package.json`), and maintains the solution's `CHANGELOG.md`.
* **`AgentSocrates`**: Triggers Socratic questioning and explains complex software engineering concepts relevant to the active context during the development lifecycle when Learning Mode is activated.

### 2. Tools Definition
Custom tools are defined using the `FunctionTool` class from `@google/adk/tools` with type validation through `zod` schemas:
* `escribirArchivoWorkspace` (writes/updates files in the workspace)
* `leerArchivoWorkspace` (reads files in the workspace)
* `borrarArchivoWorkspace` (deletes files from the workspace)
* `ejecutarComandoWorkspace` (executes terminal commands in the workspace root)
* `ejecutarPruebasPytest` (validates workspace tests)

### 3. Runner Execution
To execute the agents asynchronously, the SDK's `InMemoryRunner` is utilized as follows:

```typescript
const runner = new InMemoryRunner({ agent });
const userMessage = { role: 'user', parts: [{ text: prompt }] };

for await (const event of runner.runAsync({
  userId: 'user_123',
  sessionId: 'session_123',
  newMessage: userMessage
})) {
  // Process LLM streaming events
}
```

### 4. Dynamic Skill Injection
To improve reasoning capabilities, the server dynamically loads skills from the skills directories and injects them as standard context inside each agent's system instruction (`instruction` parameter):
* **Developer Skills** (`skills/dev/`): Loaded only from the server directory to guide the agents' internal development process. Includes rules for Core Stack, ADK TypeScript, GitFlow Orchestrator, and Multi-Agent Coach.
* **User Solution Skills** (`skills/user/`): Loaded from both the server directory and the active workspace directory to instruct the agents on specific technologies for the active solution (e.g., Express API Development, React UI Development, Zod Schemas, or Python Solutions).

---

## Frontend Structure (React + TypeScript)

The frontend is built on **React + TypeScript + Vite** using **Tailwind CSS v3** for a modern, clean, and premium UI.
* **Main Component**: [src/App.tsx](file:///Users/nicolas/Code/gemma_sdk_ag/src/App.tsx)
* **Global Styles**: [src/index.css](file:///Users/nicolas/Code/gemma_sdk_ag/src/index.css) utilizing glassmorphism and radial gradients.

