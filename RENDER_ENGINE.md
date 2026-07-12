# FilmAI Render Engine Manual

This document details the scheduling, caching, and hardware metrics of the **Distributed Render Engine** in FilmAI Studio.

---

## 1. GPU Hardware Acceleration (NVENC/Pro)
The render engine utilizes hardware acceleration layers to optimize frame compilation speeds:
- **NVENC Encoding**: Offloads encoding workloads to dedicated silicon units, producing typical speeds of 45-95 frames per second (fps).
- **Format Profiles**: Supported profiles are automatically configured (e.g. YouTube, ProRes) for output wrappers (MP4, MKV).

---

## 2. Priority Scheduling & CPU Schedulers
Jobs are queued and sorted according to their priority class:
- **Priority Classes**: `critical` (immediate slot bypass) > `high` (pre-emption prioritisation) > `medium` (standard FIFO queue) > `low` (idle execution).
- **VRAM Scheduling**: Schedulers check target GPU VRAM values before allocation to prevent memory overloading crashed errors.
- **CPU Scheduling**: Schedulers track allocated worker core counts to avoid hyper-threading bottleneck resource constraints.

---

## 3. Render Cache Layers
To prevent redundant rendering passes, the system maintains a distributed render cache:
- **Cache Registry**: Unique asset hashes (e.g. `asset_hash_208f238c`) are mapped to output file paths.
- **Flushing Cache**: Active cache stores can be flushed manually or when worker clusters auto-resync.

---

## 4. Cost Multiplication Table
Pre-execution estimation calculates resource costs:
- **Resolution factors**: `1080p` (1.0x) | `2k` (1.5x) | `4k` (3.0x).
- **Hardware factors**: `Local GPU` ($0.00/frame) | `RTX 4090 Cloud` ($0.02/frame) | `A100 Enterprise Cloud` ($0.05/frame).
