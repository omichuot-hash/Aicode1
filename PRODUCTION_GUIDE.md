# FilmAI Studio Enterprise Production Guide

This guide details clustered database architectures, security vaults, and multi-region scaling models for FilmAI Studio Enterprise.

---

## 1. Database Clustering & Replication
In production tiers, the database uses a PostgreSQL cluster:
- **Primary Node**: Handles write traffic.
- **Replica Nodes**: Two read-only replicas (`postgres-replica-1`, `postgres-replica-2`) handle dashboard lookups.
- **PgPool II / HAProxy**: Load-balances connections and handles failover routing.

---

## 2. Redis Cache Shards
Cache scalability is achieved using a Redis Cluster:
- **Sharding Layout**: 3 primary shards with automatic fallback replica nodes.
- **Eviction Strategy**: LFU (Least Frequently Used) cache eviction to keep fast retrieval layers clean.

---

## 3. Storage Abstraction (MinIO / S3)
Objects are saved to S3 or local MinIO instances:
- **Bucket Names**: `filmai-assets-bucket`.
- **CDN Integrations**: Cloudflare CDN proxies caching requests with cache hit ratios averaging >94%.
