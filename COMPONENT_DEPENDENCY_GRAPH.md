# Component Dependency Graph: FilmAI Studio Enterprise Redesign

This document details the hierarchy, rendering relationship, and implementation order of all components involved in the upcoming Phase 1 platform redesign.

---

## 1. Hierarchy & Rendering Tree

The following diagram maps out how components nest inside each other under the main dashboard page:

```mermaid
graph TD
    A[Root Layout: layout.tsx] --> B[Main Workspace: page.tsx]
    B --> C[Sidebar Shell: DashboardSidebar / WorkspaceHeader]
    B --> D[Dashboard Shell: page.tsx - Main Dashboard tab]
    D --> E[Top Bar: DashboardHeader]
    D --> F[Metrics Row: DashboardStatistics]
    D --> G[Active Job Monitor: DashboardQueue]
    F --> H[Layout Shell: DashboardCard]
    G --> H
```

---

## 2. Component Dependency Table

| Parent Component | Child Component | Dependency Direction | Data Floods |
| :--- | :--- | :--- | :--- |
| **`layout.tsx`** | `page.tsx` | Downward | Root metadata, styling context. |
| **`page.tsx`** | `DashboardSidebar` | Bidirectional | Current tab status, active workspace state, user metadata. |
| **`page.tsx`** | `DashboardHeader` | Downward | Search states, notification counts. |
| **`page.tsx`** | `DashboardStatistics` | Downward | Summary object payload. |
| **`page.tsx`** | `DashboardQueue` | Bidirectional | Real-time queue array, cancel job callback triggers. |
| **`DashboardStatistics`** | `DashboardCard` | Downward | Styling class configurations. |
| **`DashboardQueue`** | `DashboardCard` | Downward | Styling class configurations. |

---

## 3. Implementation Order Breakdown

To ensure correct builds, code must be implemented starting from the leaf nodes up to the container pages:

1. **`DashboardCard`**: Pure styling shell. No external dependencies.
2. **`DashboardStatistics`**: Relies on `DashboardCard` for panel wrappers.
3. **`DashboardQueue`**: Relies on `DashboardCard` for list containers.
4. **`DashboardHeader`**: Top bar layout.
5. **`DashboardSidebar`**: Navigation controls.
6. **`page.tsx` (Integration)**: Wire up the elements, loading structures, and context triggers.
