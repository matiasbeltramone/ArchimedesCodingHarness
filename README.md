# Premium Multi-Agent Coach (React + TypeScript + Vite + Tailwind)

This is a modern, interactive dashboard to manage and interact with the multi-agent workflow powered by **google-adk** and **Gemma 4**.

## Architecture

* **Frontend**: React, TypeScript, Tailwind CSS, Vite.
* **Backend**: Node.js/TypeScript server configured with modular files under `backend/` (`events.ts`, `llm.ts`, `tools.ts`, `agents.ts`, `server.ts`) and booted from the entrypoint [multi_agent.ts](file:///Users/nicolas/Code/gemma_sdk_ag/multi_agent.ts).
* **Agents**: A collaborative team of specialized agents led by `AgentCoach` (featuring `AgentGitFlowManager`, `AgentAnalyst`, `AgentDeveloper`, `AgentCodeReviewer`, `AgentValidator`, and `AgentReleaseManager`) working in an interactive stateful lifecycle to resolve requirements, check code quality, version the solution, and handle Git branching and commits.

---

## Key Features

1. **Interactive Git-Style Diff Viewer**: Proposed code modifications are rendered inside a premium code viewer highlighting additions (green), deletions (red), and boundary headers, alongside line-change counters.
2. **Individual File Approvals**: Each file write/delete and shell command execution requires a confirmation prompt in the user interface.
3. **Compilation Verification Loop**: The developer agent automatically compiles code using project scripts (like `npm run build` or `npx tsc --noEmit`) to verify correctness. In case of errors, it enters a correction loop to solve type errors.
4. **Context Telemetry & Session Dashboard**: Real-time tracking of agent actions, elapsed time, session history, and admin-only user monitoring tools.

---

## Prerequisites and Installation

### 1. Install Dependencies
Install the required npm packages:
```bash
npm install
```

---

## Running the Project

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

## How It Works
Open the frontend application in your browser. You will be presented with an interactive chat interface where you can see the agents live:
1. **AgentCoach** parses package files, folder hierarchy, and solution contexts to feed other agents with instant setup data.
2. **AgentGitFlowManager** checks out a feature branch from development and prepares conventional commit environments.
3. **AgentAnalyst** gathers requirements and produces technical specifications, explicitly outlining files targeted for modification.
4. **AgentDeveloper** implements code, evaluates dependencies, runs compilation loops to guarantee build-ability, and requests user approval for edits.
5. **AgentCodeReviewer** audits the code structure, style rules, and runs quality checks (linters).
6. **AgentValidator** validates the implementation using test suites and execution logs.
7. **AgentReleaseManager** increments the solution's semantic versioning, modifying package configurations and logging to `CHANGELOG.md`.
8. **AgentGitFlowManager** commits the changes and orchestrates the merging processes.

---

## 📖 Detailed Guides
* For a comprehensive blueprint on running the harness with **Gemma 4** via **LM Studio** and adding custom skills, see the [Antigravity Multi-Agent Harness Guide](file:///Users/nicolas/Code/gemma_sdk_ag/GUIDE.md).
