# Module Specification: Prompt Library (PROMPT_LIBRARY)

## 1. Purpose
Provides version-control capabilities, template compilation tools, and testing sandboxes for system and user prompt templates.

## 2. Features
* Prompt version history tracking.
* Template compilation parser (replaces variables: `{{ screenplay_text }}`).
* Multi-model sandbox viewer (compares agent behaviors across different parameters).
* Standard prompt library presets (built-in templates for screenplay formatting).

## 3. User Flow
1. Developer/Admin enters the Prompt Editor.
2. Developer selects a prompt template (e.g. `storyboard_director`).
3. Developer modifies prompt text, adding template variable tags.
4. Developer runs the prompt against mock inputs in the sandbox to preview outputs.
5. Developer saves the changes, generating a new version marker.

## 4. UI Components
* **Prompt Editor Canvas:** Monaco-based code editor pane with syntax highlighting.
* **Variable Checklist Sidebar:** Panel tracking valid variables available in the active context.
* **Testing Sandbox Split-Pane:** Interface showcasing test runs and results.

## 5. Database Tables
* `prompts`: Stores template keys, descriptions, and variable requirements.
* `prompt_versions`: Stores prompt strings, version numbers, and user profiles.

## 6. API Endpoints
* **GET** `/api/v1/prompts` (lists templates).
* **POST** `/api/v1/prompts/{id}/versions` (saves revision).
* **POST** `/api/v1/prompts/compile` (evaluates template output for debugging).

## 7. AI Workflow
* **Template Testing:** Sends compiled sandbox scripts to LLM APIs (Gemini/OpenAI) to verify structural layout compatibility.

## 8. Background Jobs
* None (Database-driven configuration files).

## 9. Future Scalability
* Automated prompt tuning (uses agent feedback loops to iteratively refine prompts based on output evaluations).
