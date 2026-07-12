# FilmAI Studio Enterprise — Production Deployment Guide

This guide details steps to configure and boot the platform in production environments.

---

## 1. Nginx SSL Setup
Mount production certificates:
```bash
# Generate dynamic DH parameters to harden SSL cipher trades
openssl dhparam -out certs/dhparam.pem 2048
```
Mount Nginx volume certs in `docker-compose.prod.yml`:
- Private Key: `/etc/ssl/private/filmai_platform.key`
- Certificate: `/etc/ssl/certs/filmai_platform.crt`

---

## 2. Platform Boot Procedures
Use Docker Compose to deploy the stack:
```bash
# Clean builds and spin up stack in detached mode
docker-compose -f docker-compose.prod.yml up --build -d
```

---

## 3. Kubernetes manifests Deployments
For Helm installations:
```bash
helm upgrade --install filmai-studio ./charts/filmai-studio \
  --set ingress.hosts[0].host=studio.filmai-platform.internal \
  --set ingress.ssl.secretName=filmai-ssl-certs
```
