# Rollback Guide

Steps to safely revert a deployment in the event of an outage or regression.

---

## 1. Application Container Rollback
To revert back to the previous stable release container:
```bash
# Pull the target stable release tag
docker compose pull app:v1.2.0-stable

# Restart services
docker compose up -d --no-deps app
```

## 2. Database Schema Rollback
If schema migrations caused compatibility issues:
1. Revert container version to lock Drizzle code models.
2. Restore the database snapshot taken during the deployment step:
```bash
pg_restore -d filmai_db /backups/filmai_db_pre_deploy.dump
```
3. Run Drizzle migrations check:
```bash
bun run db:migrate --check
```
