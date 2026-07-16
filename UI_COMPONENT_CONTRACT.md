# UI Component Contract: FilmAI Studio Enterprise Redesign

This document establishes the strict contract specifications for all components involved in the upcoming Phase 1 platform redesign. All component code must adhere to these contracts.

---

## 1. DashboardSidebar (Refactored WorkspaceHeader)

| Spec Section | Details |
| :--- | :--- |
| **Purpose** | Central workspace-level navigation shell featuring Collapsible Category groups, Active Workspace Selector, Active Role display, User details, and a dynamic Credits Progress Tracker. |
| **Props** | `userEmail: string`<br>`userRole: string`<br>`workspaceName: string`<br>`credits: number`<br>`activeTab: TabType`<br>`setActiveTab: (tab: TabType) => void`<br>`logout: () => void`<br>`workspaces: Workspace[]`<br>`activeWorkspaceId: string \| null`<br>`onWorkspaceSelect: (id: string) => void` |
| **Internal State** | `collapsed: Record<string, boolean>` (controls side navigation groups collapse states) |
| **Events** | `onWorkspaceSelect(id: string)`: Triggered on choosing a different active workspace.<br>`setActiveTab(tab: TabType)`: Navigates tabs.<br>`logout()`: Triggers session termination. |
| **API Dependencies** | `GET /api/v1/workspaces` (to populate workspace options)<br>`POST /api/v1/auth/logout` |
| **Shared Types** | `TabType` (defined in [WorkspaceHeader.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/WorkspaceHeader.tsx))<br>`Workspace` |
| **Loading State** | Skeleton loader for workspaces list during async initialization. |
| **Empty State** | Fallback message: "No Workspaces Found" if the array is empty. |
| **Error State** | Native dropdown defaults to current workspace name if DB retrieval fails. |
| **Responsive Behavior** | Collapses to compact icons-only column on tablets (`< 1024px`) and transitions to a floating bottom navigation bar on mobile viewports (`< 768px`). |
| **Accessibility (a11y)**| `aria-expanded` attributes on collapsed categories; custom `aria-label` tags for status icons. |
| **Keyboard Shortcuts**| `Alt + [1-4]` to jump between navigation category blocks. |
| **Animation Behavior** | Translucent backdrop blurs, sidebar expand/collapse transitions use `transition-default` (300ms cubic-bezier). |
| **Performance** | Wrapped in `React.memo` to prevent re-renders unless props (`credits`, `activeTab`, `workspaces`) modify. |
| **Reusability** | Fully reused as the persistent left navigation bar across all creative studios. |
| **Testing Strategy** | Vitest unit tests asserting active tab indicators, click handlers, and dropdown options injection. |

---

## 2. DashboardHeader

| Spec Section | Details |
| :--- | :--- |
| **Purpose** | Top status bar containing a global search bar, user notifications badge, network connectivity indicators, and active workflow status flags. |
| **Props** | `searchQuery: string`<br>`onSearchChange: (query: string) => void`<br>`notificationsCount: number`<br>`onNotificationsClick: () => void` |
| **Internal State** | `isSearchFocused: boolean`<br>`isNotificationOpen: boolean` |
| **Events** | `onSearchChange(query)`: Emitted when input value changes.<br>`onNotificationsClick()`: Opens notifications dropdown. |
| **API Dependencies** | `GET /api/v1/assets/search` (optional debounce)<br>`GET /api/v1/notifications` |
| **Shared Types** | None |
| **Loading State** | Pulse indicator for active searches. |
| **Empty State** | Notification popover shows "All caught up! 🎉" when count is 0. |
| **Error State** | red badge icon indicating websocket connectivity drop. |
| **Responsive Behavior** | Search bar collapses into a simple magnifying glass icon on mobile screens. |
| **Accessibility (a11y)**| `role="search"`, search input includes `aria-label="Global search"`, button element wrapping notification icon. |
| **Keyboard Shortcuts**| `Cmd + K` or `Ctrl + K` to focus the search bar. |
| **Animation Behavior** | Notification dropdown slides down from top (`150ms ease-out`). |
| **Performance** | Debounce searches (minimum 300ms delay) prior to triggering parent callbacks. |
| **Reusability** | Placed persistently at the top layout grid boundary of all dashboards. |
| **Testing Strategy** | Test debouncing hooks and accessibility tags using Testing Library. |

---

## 3. DashboardStatistics

| Spec Section | Details |
| :--- | :--- |
| **Purpose** | Display high-level workspace metrics (Total Projects, Current Jobs Queue, Total Render Minutes, and Credit Consumption graphs). |
| **Props** | `summary: DashboardSummary \| null`<br>`isFetching: boolean` |
| **Internal State** | None |
| **Events** | None |
| **API Dependencies** | `GET /api/v1/analytics/summary` |
| **Shared Types** | `DashboardSummary` |
| **Loading State** | Shimmer UI placeholder cards mapping metrics coordinates. |
| **Empty State** | Stats default to `0` or `--` when summary is null. |
| **Error State** | Render a subtle warning message: "Failed to reload metrics". |
| **Responsive Behavior** | CSS grid adapts: 4 columns on desktop, 2 columns on tablet, 1 column on mobile. |
| **Accessibility (a11y)**| Cards wrapped in standard `<section>` semantic tags, containing proper headers. |
| **Keyboard Shortcuts**| None |
| **Animation Behavior** | Scale-up hover transitions (`transform 200ms ease`) for statistic cards. |
| **Performance** | CSS grid properties to avoid layout shifts. |
| **Reusability** | Shared analytics dashboard component. |
| **Testing Strategy** | Verify correct value formatting (e.g., parsing decimals on credit consumption). |

---

## 4. DashboardQueue

| Spec Section | Details |
| :--- | :--- |
| **Purpose** | List active background rendering jobs, video conversions, and TTS generations with real-time progress indicators. |
| **Props** | `jobs: RenderJob[]`<br>`onCancelJob: (jobId: string) => void` |
| **Internal State** | `expandedJobId: string \| null` |
| **Events** | `onCancelJob(id)`: Triggers API call to terminate worker thread. |
| **API Dependencies** | `GET /api/v1/queue`<br>`POST /api/v1/queue/{id}/cancel` |
| **Shared Types** | `RenderJob` (Status: `pending`, `running`, `completed`, `failed`) |
| **Loading State** | Spinner or pulse dots next to progress percentages. |
| **Empty State** | Message: "No active render jobs" with a call-to-action button to create a project. |
| **Error State** | Red progress bar with retry button and error code tooltip. |
| **Responsive Behavior** | Columns hide selectively: hide duration/worker logs on viewports `< 768px`. |
| **Accessibility (a11y)**| Progress bars use standard HTML `<progress>` elements or custom attributes (`role="progressbar"`, `aria-valuenow`). |
| **Keyboard Shortcuts**| None |
| **Animation Behavior** | Pulse animations on active states; progress bars animate smoothly. |
| **Performance** | Virtualized list layout to handle 100+ concurrent worker states without lag. |
| **Reusability** | Also embedded as a sidebar tab in the video export panels. |
| **Testing Strategy** | Mock WebSocket messages and verify real-time status transitions. |

---

## 5. DashboardCard

| Spec Section | Details |
| :--- | :--- |
| **Purpose** | Reusable structural wrapper component representing glassmorphic panels. |
| **Props** | `title?: string`<br>`children: React.ReactNode`<br>`className?: string`<br>`headerAction?: React.ReactNode` |
| **Internal State** | None |
| **Events** | None |
| **API Dependencies** | None |
| **Shared Types** | None |
| **Loading State** | Full-body overlay blur effect. |
| **Empty State** | None |
| **Error State** | Boundaries catch children exceptions, replacing the body with a crash notice. |
| **Responsive Behavior** | Self-adjusting width/height coordinates. |
| **Accessibility (a11y)**| Semantic `<article>` or `<div>` wrapper depending on visual context. |
| **Keyboard Shortcuts**| None |
| **Animation Behavior** | Fade-in on mount. |
| **Performance** | Minimal lightweight styling wrapper; negligible CPU overhead. |
| **Reusability** | Foundation block used by all other dashboard cards. |
| **Testing Strategy** | Assert children insertion and correct css class composition. |
