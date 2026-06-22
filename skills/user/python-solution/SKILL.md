# Skill: Python Solutions and Dependency Management

## Objective
Enable agents to properly configure, build, test, and run Python-based solutions using standard tools (`pyproject.toml`, `pip`, `pytest`, `poetry`, or `uv`).

## Metadata
- **Name**: Python Solution Orchestrator
- **Description**: Guides agents on how to construct a python project environment, build, run, and validate it using tests.
- **Category**: Python / Packaging / Testing

## Usage Instructions

1. **Creating the Configuration (`pyproject.toml`)**:
   - Always verify the correct TOML syntax.
   - For a standard modern PEP 621 Python project, use:
     ```toml
     [build-system]
     requires = ["hatchling"]
     build-backend = "hatchling.build"

     [project]
     name = "solution"
     version = "0.1.0"
     description = "A Python solution"
     dependencies = []
     ```
   - If using `poetry`, use:
     ```toml
     [tool.poetry]
     name = "solution"
     version = "0.1.0"
     description = "A Python solution"
     authors = ["Author <author@example.com>"]

     [tool.poetry.dependencies]
     python = "^3.10"

     [build-system]
     requires = ["poetry-core>=1.0.0"]
     build-backend = "poetry.core.masonry.api"
     ```

2. **Environment Setup & Build**:
   - Detect if the user uses `uv`, `poetry`, or virtual environments (`venv`).
   - Run build commands such as `python3 -m build` or dependency syncs via `uv sync` or `pip install -e .` using `ejecutarComandoWorkspace`.

3. **Running and Testing**:
   - Run tests using the `ejecutarPruebasPytest` tool, or explicitly execute test runner commands like `pytest` or `python3 -m unittest discover` via `ejecutarComandoWorkspace`.
   - Verify the test execution output and ensure zero errors before finalizing.

4. **Final Confirmation**:
   - Once the tests pass successfully, conclude your execution by stating: "está lista la solución" (or in English/Spanish as requested, ensuring the user is notified).
