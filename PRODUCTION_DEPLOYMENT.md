# FilmAI Studio Enterprise — Production Deployment Plan

This plan details parameters for DB replication, Redis configurations, and SSL ciphers.

---

## 1. Database Clustering & Replication
PostgreSQL runs in a high-availability cluster:
- **Write Target**: `postgres-primary-0` (Handles migrations and inserts).
- **Read Targets**: `postgres-replica-1` and `postgres-replica-2`.
- **Database pool configuration**:
  - `DB_POOL_SIZE=20`
  - `DB_MAX_OVERFLOW=10`

---

## 2. Redis Caching Specification
Redis is tuned for cache performance and durability:
- **Command flags**: `redis-server --appendonly yes --maxmemory 2gb --maxmemory-policy allkeys-lru`
- **Cache Eviction**: `allkeys-lru` keeps hot data pools clean.

---

## 3. SSL Configuration
Nginx uses secure TLS parameters:
- **TLS Protocols**: `TLSv1.2 TLSv1.3`
- **Cipher suites**: `HIGH:!aNULL:!MD5`
- **Port mapping**: 443 (HTTPS) and 80 (HTTP redirect).
