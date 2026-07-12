# Refactoring & Code Cleanup Plan — FilmAI Studio

This document describes specific refactoring changes required to decouple code modules, optimize component loading, and improve layout styling.

---

## 1. Decoupling Frontend State Management
`apps/web/src/app/page.tsx` has grown to over 1,200 lines of code. It contains page navigation, state management, form submissions, and layout rendering inside a single file.

### 🛠️ Refactoring Action
- Move individual panels into separate lazy-loaded components under `apps/web/src/app/components/subtitles/` and `apps/web/src/app/components/dashboard/`.
- Convert workspace states (projects, subtitles, assets, voices, rendering jobs) into context-aware React Hooks (e.g. `useProjects`, `useSubtitles`, `useVoiceStudio`) or a lightweight state manager like Zustand.
- Use Next.js `dynamic` imports to lazy-load complex components (such as `VisualWorkflowBuilder` or `RenderFarmPanel`) only when the user selects their corresponding navigation tab.

```typescript
// Refactored page.tsx (Example)
import dynamic from 'next/dynamic';
import { useProjects } from './hooks/useProjects';

const VisualWorkflowBuilder = dynamic(() => import('./components/subtitles/VisualWorkflowBuilder'), {
  loading: () => <SkeletonCardHeight />,
});
```

---

## 2. Unifying Backend Storage Adapters
The Python backend contains multiple direct file handles and local disk writes. This prevents containerized deployments from scaling horizontally.

### 🛠️ Refactoring Action
- Refactor `UploadService` in `services/orchestrator/infrastructure/storage.py` into a unified Storage Adapter pattern using an abstract base class.
- Support runtime switches via environment variables (`STORAGE_BACKEND=s3` vs `STORAGE_BACKEND=local`).

```python
# Unified Storage Interface
class BaseStorageProvider(ABC):
    @abstractmethod
    async def upload_file(self, content: bytes, filename: str) -> dict:
        pass
        
    @abstractmethod
    async def get_download_url(self, file_id: str) -> str:
        pass
```

---

## 3. Standardizing API Errors & Validation Response
FastAPI currently raises raw `HTTPException` calls with varying payload formats. This forces the frontend to implement complex try-catch mappings.

### 🛠️ Refactoring Action
- Design a standardized API Response Envelope schema.
- Implement a global exception handler in FastAPI to format validation errors and internal server failures consistently.

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "The input data is invalid.",
    "details": [
      { "field": "email", "issue": "Invalid domain name syntax" }
    ]
  }
}
```

---

## 4. Deconstructing the Dashboard God Component
- **File**: `apps/web/app/dashboard/page.tsx`
- **Current Length**: 2700 lines
- **Problem**: Monolithic "God Component" handling multiple responsibilities (header navigation, sidebar controls, statistics, lists, jobs notifications, queue logs).
- **Priority**: Critical
- **Estimated Effort**: 4 hours
- **Refactoring Strategy**:
  Deconstruct the page into modular, reusable components inside `apps/web/src/app/components/dashboard/`:
  - `DashboardHeader`: Brand header, search input, dynamic credit counter, user profile.
  - `DashboardSidebar`: Workspace navigation controls and status badges.
  - `DashboardContent`: Core layout content container.
  - `DashboardCard`: Premium glassmorphism info/stat card template.
  - `DashboardStatistics`: Interactive graphs and telemetry meters.
  - `DashboardNotification`: Centralized sliding alert list.
  - `DashboardQueue`: Status monitor for GPU rendering and voice synthesis pipelines.
