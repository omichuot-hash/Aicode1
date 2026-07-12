# FilmAI Studio Enterprise — API Keys Setup Manual

This manual details the procedures to register and encrypt API keys for third-party AI provider models.

---

## 1. Vault Secret Key Settings
API credentials stored in the PostgreSQL database are encrypted at rest using the AES-GCM-256 algorithm. Ensure the master encryption key is configured:
```ini
# Core secrets vault encryption key (32 bytes required)
SECRET_VAULT_KEY=supersecretvaultencryptionkey32bytes!
```

---

## 2. Dynamic Keys Registration
Administrators can register keys dynamically using REST commands or by navigating to the UI workspace panel settings.
```bash
# Register a workspace credential key
curl -X POST \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "provider_name": "gemini",
    "api_key": "AIzaSyD_MOCK_GEMINI_KEY"
  }' \
  https://studio.filmai-platform.internal/api/v1/security/api-keys
```

---

## 3. Scope Controls & Access Restrictions
Keys are scoped strictly to the parent Workspace:
- Workspace members inherit access context for AI generations within the tenant boundary.
- Decrypted keys are held in memory during API requests, avoiding file cache leaks.
