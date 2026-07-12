# FilmAI Studio Enterprise — Production Environment Variables

This template contains all environment variables required to run the platform in production.

---

## 1. Gateway & Orchestrator Environment Variables (`.env.production`)

```ini
# Platform Node Settings
ENVIRONMENT=production
PORT=8000
HOST=0.0.0.0

# Database Connection Pool (PostgreSQL Cluster)
DATABASE_URL=postgresql://postgres:securepass@postgres-primary-0:5432/filmai_studio_prod
DB_POOL_SIZE=20
DB_MAX_OVERFLOW=10

# Redis Cache Cluster Config
REDIS_URL=redis://redis-cluster:6379/0

# Object Storage credentials (S3/MinIO)
OBJECT_STORAGE_ENDPOINT=s3.us-east-1.amazonaws.com
OBJECT_STORAGE_BUCKET=filmai-assets-bucket
OBJECT_STORAGE_ACCESS_KEY=AKIAIOSFODNN7EXAMPLE
OBJECT_STORAGE_SECRET_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY

# Security & Secrets Encryption
JWT_SECRET=supersecretjwtsecretkey
SECRET_VAULT_KEY=supersecretvaultencryptionkey32bytes!
SESSION_EXPIRY_MINUTES=60
REFRESH_TOKEN_EXPIRY_DAYS=7

# SSO Provider Integrations
GOOGLE_CLIENT_ID=google-oauth-client-id
GOOGLE_CLIENT_SECRET=google-oauth-client-secret
GITHUB_CLIENT_ID=github-oauth-client-id
GITHUB_CLIENT_SECRET=github-oauth-client-secret
MICROSOFT_CLIENT_ID=microsoft-oauth-client-id
MICROSOFT_CLIENT_SECRET=microsoft-oauth-client-secret
```
