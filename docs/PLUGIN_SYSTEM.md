# Plugin Architecture Specification

This document details the extensible plugin architecture for FilmAI Studio, enabling third-party developers to register custom AI models, subtitle parsers, timeline transitions, and external integrations.

---

## 1. Plugin System Topology

To prevent third-party plugins from destabilizing the core platform, we enforce process-level and resource-level isolation using a gRPC micro-sidecar pattern or WebAssembly (WASM) runner bounds.

```
       +------------------------------------------------+
       |           FilmAI Studio Host Process           |
       +------------------------------------------------+
             |                                    |
             | (gRPC over Unix Socket)            | (WASM Sandbox)
             v                                    v
+-------------------------+            +---------------------+
|  Out-of-Process Sidecar |            |  In-Memory Plugin   |
| (GPU / Neural Engines)  |            | (Subtitle / Parsers)|
+-------------------------+            +---------------------+
```

---

## 2. Plugin SDK (Software Development Kit)

Plugins are written in Python (for model-heavy tasks) or TypeScript (for timeline modifiers). The SDK provides abstract base classes that all custom plugins must implement.

### 2.1 Python Plugin SDK Interface
```python
from abc import ABC, abstractmethod
from typing import Dict, Any

class FilmAIPlugin(ABC):
    @abstractmethod
    def get_manifest(self) -> Dict[str, Any]:
        """Returns plugin configuration metadata, scopes, and properties."""
        pass

    @abstractmethod
    async def initialize(self, context: Dict[str, Any]) -> bool:
        """Executed during system boot. Verifies resources and licenses."""
        pass

    @abstractmethod
    async def execute(self, action: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        """Triggers specific plugin actions (e.g., custom voice generation)."""
        pass

    @abstractmethod
    async def shutdown(self) -> None:
        """Cleans up memory allocations, active files, and network sockets."""
        pass
```

### 2.2 TypeScript Timeline Modifier SDK Interface
```typescript
export interface TimelinePlugin {
  getManifest(): PluginManifest;
  onTimelineLoad(timeline: TimelineData): Promise<TimelineData>;
  onBeforeRender(timeline: TimelineData): Promise<TimelineData>;
}
```

---

## 3. Plugin API

Plugins communicate with the FilmAI core platform through a secure, permission-scoped API Gateway. The host exposes specific service hooks:

* **Audio Output Hook:** Allows plugins to stream raw audio tracks directly back to the timeline compositor.
* **Metadata Query Hook:** Allows plugins to query project settings, aspect ratios, and character listings.
* **Storage Hook:** Allows plugins to request read/write privileges for specific S3 asset keys.

---

## 4. Plugin Lifecycle

The platform coordinates plugins through five lifecycle stages:

```
  +--------------+       +--------------+       +--------------+
  |  1. Discovery| ----> |  2. Load &   | ----> |  3. Execution|
  |              |       |   Validation |       |              |
  +--------------+       +--------------+       +--------------+
                                                       |
                         +--------------+       +------v-------+
                         |  5. Unload & | <---- | 4. Monitoring|
                         |   Shutdown   |       |              |
                         +--------------+       +--------------+
```

1. **Discovery:** The Orchestrator scans folder structures (`/plugins` and `/packages`) for `plugin.json` manifest configurations on boot.
2. **Load & Validation:** Verifies semantic compatibility and checks that requested permissions are authorized by the administrator.
3. **Execution:** Mounts plugin interfaces into active worker task chains.
4. **Monitoring:** Monitors plugin memory use and handles execution errors.
5. **Unload & Shutdown:** Closes connections and unloads weights to free up GPU memory.

---

## 5. Plugin Permission System

Plugins must declare their required system access inside a manifest config file. The platform rejects any call to undeclared resources.

### Manifest File Example (`plugin.json`)
```json
{
  "id": "elevenlabs-studio-voices",
  "name": "ElevenLabs Studio Voices",
  "version": "1.4.2",
  "minSystemVersion": "1.0.0",
  "permissions": [
    "network:api.elevenlabs.io",
    "storage:read-write",
    "workspace:projects:read"
  ],
  "entrypoint": "main.py"
}
```

### Permission Scopes
* `network:<domain>`: Grants outbound HTTP connections to specific domain coordinates. Wildcard network operations are prohibited.
* `storage:read` / `storage:read-write`: Grants read/write access to project storage buckets.
* `workspace:<projects|characters>:<read|write>`: Limits database data scopes.

---

## 6. Plugin Versioning

We enforce **Semantic Versioning (SemVer)** specifications for all plugins.
* **Major (X.0.0):** Breaking SDK modifications. Core system will refuse to load outdated major versions.
* **Minor (0.Y.0):** Adding new features or models within backward-compatible boundaries.
* **Patch (0.0.Z):** Backward-compatible security updates and bug fixes.

---

## 7. Plugin Installation & Deployment

### 7.1 Local Scaffolding Layout
Plugins are installed inside the `/packages` or `/services` workspaces, keeping their structure isolated:
```
c:/Ai studio/packages/plugins/
└── custom-tts-engine/
    ├── src/
    │   └── main.py
    ├── plugin.json
    ├── requirements.txt
    └── README.md
```

### 7.2 Installation Steps
1. User uploads a plugin zip archive or selects it from the marketplace dashboard.
2. The orchestrator extracts files to a temporary directory.
3. The platform validates the `plugin.json` signature and prompts the admin to approve permissions scopes.
4. System executes dependency installations (e.g. `pip install -r requirements.txt --target=lib/`).
5. The plugin is registered and loaded during the next worker cycle.

---

## 8. Plugin Isolation & Sandboxing

To guarantee enterprise-grade security, third-party plugins are isolated using three safety guardrails:

1. **Process Isolation:** Non-verified Python plugins run in separate sidecar subprocesses with restricted access limits. They are blocked from importing modules from the main orchestrator gateway environment.
2. **Resource Constraints:** Sidecar containers are limited using Linux cgroups (e.g., maximum 4GB RAM, 10% CPU usage bounds) to prevent resource hogging.
3. **WebAssembly (WASM) Sandbox:** Frontend visual timeline plugins are executed inside a sandboxed browser WebAssembly runtime, blocking direct cookies, localStorage, or cross-domain browser requests.
