# FilmAI Studio Enterprise — Database Backup Strategy

This document details cron schedules, backup scripts, and storage retention limits.

---

## 1. Backup Cron Schedules
Backups are executed automatically via cron loops:
- **Daily database snapshot**: Run daily at `02:00 UTC` (`0 2 * * *`).
- **Weekly database snapshot**: Run weekly at `03:00 UTC` Sunday (`0 3 * * 0`).

---

## 2. Retention Limits
- Daily snapshots are stored for **30 days**.
- Weekly snapshots are stored for **90 days**.

---

## 3. Script Snippet (`backup_snapshot.sh`)
```bash
#!/bin/bash
SNAPSHOT_NAME="backup_$(date +%F_%H%M%S).sql.gz"
pg_dump -h postgres-primary-0 -U postgres filmai_studio_prod | gzip > /tmp/$SNAPSHOT_NAME
aws s3 cp /tmp/$SNAPSHOT_NAME s3://filmai-backups-bucket/db/$SNAPSHOT_NAME
rm /tmp/$SNAPSHOT_NAME
```
