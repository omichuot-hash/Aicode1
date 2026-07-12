# FilmAI Studio Enterprise — Operations Monitoring Guide

This guide details configurations for Prometheus scrapers, Alertmanager rules, and Grafana.

---

## 1. Prometheus Config Scopes
Scrape target definitions:
```yaml
scrape_configs:
  - job_name: 'filmai-orchestrator'
    metrics_path: '/api/v1/monitoring/metrics'
    static_configs:
      - targets: ['orchestrator-backend:8000']
```

---

## 2. Alertmanager Configurations
Route alerts to Slack or PagerDuty:
```yaml
route:
  receiver: 'slack-notifications'
  group_by: ['alertname']
  group_wait: 10s
  group_interval: 5m
  repeat_interval: 3h
receivers:
- name: 'slack-notifications'
  slack_configs:
  - api_url: 'https://hooks.slack.com/services/T00/B00/X00'
    channel: '#filmai-alerts'
```

---

## 3. Loki Logging integration
Nginx container and application logs are scraped using a Promtail agent, filtering by `level="ERROR"` to trigger alerts.
