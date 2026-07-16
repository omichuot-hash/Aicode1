# UI Impact Analysis: FilmAI Studio Enterprise Redesign

This document outlines the detailed UI/UX impact analysis for the FilmAI Studio Enterprise platform upgrade (Sprint 10 & 11). It details the visual and structural modifications required to transition from a prototype to a production-grade Enterprise SaaS platform, specifically analyzing the impact of modifying `globals.css` and `WorkspaceHeader.tsx`.

---

## 1. Scope of Impacted Code & Files

### 1.1 Every File That Will Be Modified
- **[MODIFY] [globals.css](file:///c:/Ai%20studio/apps/web/src/app/globals.css)**: Centralized design system styles, utility classes, and glassmorphic theme definitions.
- **[MODIFY] [WorkspaceHeader.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/WorkspaceHeader.tsx)**: Navigation architecture, sidebar groups, active workspace state selector, role-based controls, and credits progress tracker.
- **[MODIFY] [page.tsx](file:///c:/Ai%20studio/apps/web/src/app/page.tsx)**: Deconstruct the massive page container (1254 lines) and move individual tab layouts into separate dashboard components.
- **[MODIFY] [layout.tsx](file:///c:/Ai%20studio/apps/web/src/app/layout.tsx)**: Refactor root layout to support dynamic routing or persistent panels.

### 1.2 Every New Component That Must Be Created
- **[NEW] `DashboardHeader.tsx`**: Header bar for stats, search bar, notifications, and user status.
- **[NEW] `DashboardSidebar.tsx`**: Re-scoped collapsible navigation panel (re-factored from `WorkspaceHeader`).
- **[NEW] `DashboardStatistics.tsx`**: Visual cards representing render times, credits consumption, and project stats.
- **[NEW] `DashboardQueue.tsx`**: Active background job progress monitor (rendering queues, transcode states).
- **[NEW] `DashboardCard.tsx`**: Reusable panel wrapper utilizing custom glassmorphic properties.

### 1.3 Every Component That Should Be Split
- **`page.tsx` (Main Workspace)**: Currently acts as a monolithic page containing dashboard views, project lists, and editor integrations. Must be split into:
  - `/app/dashboard/` folder layout and nested pages.
  - Sub-views: `ProjectGrid.tsx`, `NewProjectModal.tsx`, `SystemStatusPanel.tsx`.

### 1.4 Every Shared Component That Should Be Reused
- **[ui/button.tsx](file:///c:/Ai%20studio/apps/web/src/components/ui/button.tsx)**: Standardized UI action button.
- **`AssetSidebar.tsx`**: Reused for managing uploaded voice clips, scripts, and video reference clips.
- **`LoginForm.tsx`**: Kept isolated for authenticating users.

---

## 2. System Layer & Structural Impacts

### 2.1 CSS Files Affected
- **`apps/web/src/app/globals.css`**: Update variables (`--bg-app`, `--bg-panel`, `--accent-primary`) to establish a uniform glassmorphic dark theme, add CSS micro-animations for hover states, scroll bars (`.sidebar-scroll`), and layout grids.

### 2.2 Layout Files Affected
- **`apps/web/src/app/layout.tsx`**: Incorporates the unified font systems ('Space Grotesk' & 'DM Sans') and global grid wrapper.

### 2.3 Navigation Files Affected
- **`apps/web/src/app/components/WorkspaceHeader.tsx`**: Controls layout switches (`activeTab` state logic). Will be refactored to support path-based routing or nested view controllers.

### 2.4 Theme Files Affected
- **`tailwind.config.ts`** & **`globals.css`**: Need to ensure CSS color tokens map cleanly between vanilla Tailwind configurations and custom root variables.

### 2.5 Icon System Changes
- Replace basic emoji representations (e.g. 📊, ✍️, ✂️) inside `WorkspaceHeader.tsx` with unified vector icons (e.g., Lucide React or Radix Icons) to elevate the premium feel.

### 2.6 Responsive Changes
- Sidebar navigation (`WorkspaceHeader.tsx`) needs to automatically collapse to a bottom-docked navigation bar or compact icon-only column on smaller viewports (mobile/tablet).
- Large grids inside `page.tsx` must adapt from 4 columns to 1 column using flexible CSS media queries.

---

## 3. Dependency Tree & Implementation Order

```mermaid
graph TD
    A[1. Design Tokens & Globals: globals.css] --> B[2. Shared Elements: button.tsx]
    B --> C[3. Navigation Shell: WorkspaceHeader / Sidebar]
    C --> D[4. Layout Restructuring: layout.tsx & page.tsx deconstruction]
    D --> E[5. Sub-Views: DashboardHeader, DashboardStatistics, DashboardQueue]
    E --> F[6. Page Integration: page.tsx tabs wiring & validation]
```

### Implementation Sequence:
1. **Foundation (`globals.css`)**: Apply design system variables, glassmorphic panels, and transition tokens.
2. **Icons & UI Atoms (`button.tsx`)**: Import Lucide React or standard SVG shapes to replace inline emojis.
3. **Shell Layout (`WorkspaceHeader.tsx`)**: Refactor the sidebar shell with support for collapsibility, active tenant switching, and credit progress bar animations.
4. **Deconstruction of `page.tsx`**: Break up the main entrypoint into specialized modules.
5. **Validation**: Test compile using Next.js/TypeScript and verify responsive behavior across devices.
