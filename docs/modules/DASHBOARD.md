# Module Specification: Studio Dashboard (DASHBOARD)

## 1. Purpose
Serves as the central control panel for FilmAI Studio, displaying active render jobs, consumption metrics, tenant usage analytics, and recent project shortcuts.

## 2. Features
* Live progress overview of active rendering and speech synthesis tasks.
* Credit consumption charts tracking usage against daily budgets.
* Storage capacity trackers mapping asset sizes across projects.
* Activity logs detailing workspace changes.

## 3. User Flow
1. Authenticated user enters the platform and lands on the dashboard.
2. User reviews remaining credit balances and active rendering task cards.
3. User selects a recent project card or clicks "New Project Template" to initiate workspace actions.

## 4. UI Components
* **Metrics Grid:** Translucent cards showing credits, projects, team members, and rendering tasks.
* **Usage Line Chart:** Visual graph tracking credit consumption trends over time.
* **Active Jobs Sidebar:** Interactive task progress list displaying stage descriptions.
* **Template Showcase:** Cards listing quick-start cinematic presets.

## 5. Database Tables
* `workspaces`: Fetches credit metrics and project lists.
* `render_jobs`: Queries active tasks tracking compile completion metrics.
* `workspace_audit_logs`: Lists workspace edit histories.

## 6. API Endpoints
* **GET** `/dashboard/summary` (aggregated stats payload).
* **GET** `/dashboard/credits/history` (daily usage data points for charts).
* **GET** `/dashboard/jobs/active` (list of active timeline compilation jobs).

## 7. AI Workflow
* **Dashboard Recommendation Agent:** Evaluates workspace activity logs to suggest optimization guides (e.g. "You have unused character voices, archive them to save cache space").

## 8. Background Jobs
* **Billing Aggregator:** Nightly CRON task compiling workspace credit balances and audit trails into analytics tables.
* **Storage Monitor:** Daily scan measuring disk sizes in S3 buckets.

## 9. Future Scalability
* Implement WebSocket dashboard channels to stream usage metrics in real-time, bypassing regular API polling.
