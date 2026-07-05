# Antigravity Multi-Agent Harness Guide (Gemma 4 & LM Studio)

This document provides a detailed blueprint and operational guide for reproducing the Google Antigravity multi-agent harness locally using **Gemma 4** powered by **LM Studio**.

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
```

### Key Components

1. **Frontend App ([src/App.tsx](file:///Users/nicolas/Code/gemma_sdk_ag/src/App.tsx))**: An interactive dashboard supporting phase transitions (Coach ➔ Analyst ➔ Developer ➔ Validator ➔ Release), message logging, approval interfaces for file edits and shell commands, and language controls.
2. **Backend Server ([backend/server.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/server.ts))**: Manages sessions, states, and coordinates the sequential execution of agents during developer phases.
3. **Orchestrator Registry ([backend/llm.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/llm.ts))**: Custom wrapper class `LocalGeminiLlm` extending the SDK's `Gemini` base class. It overrides API payload structures to convert Gemini content history and tools schemas into OpenAI format and directs requests to `http://localhost:1234/v1/chat/completions`.
4. **Dynamic Skill Injection ([backend/agents.ts](file:///Users/nicolas/Code/gemma_sdk_ag/backend/agents.ts))**: Reads folders under `/skills/dev/` and `/skills/user/` and injects their contents directly into system instructions of matching agents prior to execution.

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

## ➕ How to Add a New Skill

To increase the capabilities of the agent team (e.g., adding a skill for Docker deployment or writing tests with Vitest):

1. **Create a Directory**: Create a folder under `skills/user/` or `skills/dev/` (e.g., `skills/user/vitest-testing/`).
2. **Create a `SKILL.md` File**: Place your instructions inside. Ensure you include standard metadata.

### Example: `skills/user/vitest-testing/SKILL.md`
```markdown
# Skill: Vitest Testing Suite

## Objective
Enable agents to write, configure, and execute test suites using Vitest in React and TypeScript workspaces.

## Metadata
- **Name**: Vitest Testing Assistant
- **Description**: Patterns, assertions, mock setups, and execution parameters for Vitest.
- **Category**: Quality Assurance / Testing

## Core Guidelines
1. **File Naming**: Write tests in files ending with `*.test.ts` or `*.test.tsx`.
2. **Assertions**: Prefer `expect().toBe()`, `expect().toEqual()`, and `expect().toBeDefined()`.
3. **Mocking**: Use `vi.mock()` for mocking external packages or network requests.
4. **Execution**: Run testing checks by executing `npm run test` or `npx vitest run`.
```

3. **Re-execute/Scan**: The backend automatically loads the newly added skill next time an agent runs because `loadDevSkills()` and `loadUserSkills()` dynamically scan the directories upon agent startup.
