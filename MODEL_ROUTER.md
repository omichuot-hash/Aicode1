# Multi-Provider Auto Routing & Optimization Manual

This document details scoring equations, cost/latency optimization strategies, and pre-emption failover topologies for the FilmAI Router.

---

## 1. Auto Routing Optimization Strategies
Requests can be routed according to three separate optimization strategies:
1. **Cost Optimized**:
   - Matches models matching the targeted capability.
   - Sorts models by `cost_per_1k_tokens` ascending.
   - Selected model is dispatched to the lowest-cost option.
2. **Latency Optimized**:
   - Sorts models by dynamic latency (ms) values calculated in benchmark tests.
   - Selected model is dispatched to the fastest option.
3. **Hybrid Balanced**:
   - Computes a weighted score combining cost and latency metrics:
     $$\text{Score} = (\text{Cost per 1k} \times 100,000) + \left(\frac{\text{Latency ms}}{10.0}\right)$$
   - The candidate model with the lowest Score is selected.

---

## 2. Dynamic Failovers Topology
When a primary route experiences degradation or is flagged offline by health checks:
1. The routing engine checks the candidate's fallback list (e.g. `openai-gpt-4o` falls back to `gemini-1.5-pro` then `claude-3-5-sonnet`).
2. The router walks down the fallback path, querying provider status registry records.
3. The first healthy fallback node is selected.
4. Failover events increments failovers metric totals.

---

## 3. Benchmark Sweeps
Roundtrip tests are conducted by the benchmarking module:
- Latency metrics are refreshed dynamically.
- Reliability ratios are updated, which penalize degraded providers.
