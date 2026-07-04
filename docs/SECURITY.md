# Security & Compliance Specification

This document details the security layers, encryption protocols, access controls, and compliance features implemented across the FilmAI Studio ecosystem.

## 1. Authentication & Authorization
* **OAuth 2.0 & JWT:** User login operations use signed JSON Web Tokens (JWT) encrypted with HMAC SHA-256 keys. Tokens expire in 2 hours, requiring refresh token validation.
* **Role-Based Access Control (RBAC):** Permissions are validated at the API Gateway layer:
  * **Viewer:** Read-only access to projects and completed videos.
  * **Editor:** Create/edit screenplays and change layout alignments. Cannot initiate expensive AI model renderings.
  * **Creator:** Full access to trigger AI voice cloning and video synthesis tasks.
  * **Admin:** Manage billing, API integrations, provider keys, and user memberships.

## 2. API Key Protection
* All external AI provider tokens (e.g. Gemini API keys, ElevenLabs keys) are stored in the database.
* They are encrypted at rest using **AES-256-GCM** with a primary server secret key stored outside the database as an environment variable (`MASTER_ENCRYPTION_KEY`).
* Secrets are decrypted only in memory during external client dispatch.

## 3. Data Protection & File Security
* **Data in Transit:** All connections must use TLS 1.3. Non-SSL endpoints are redirected to secure ports.
* **Voice Profiles (Biometrics):** User-uploaded voice samples used for voice cloning are highly sensitive. 
  * Files are stored in private, non-public bucket storage.
  * Presigned URLs with 15-minute expiration bounds are used to stream sample files to workers.
  * Voice models are isolated to specific workspace projects.

## 4. Input Moderation & Safety Filters
* **Script Filtering:** Before processing screenplays, the text is evaluated by a moderation filter to block abusive content, hate speech, and graphic violence.
* **Image/Video Prompts:** Storyboard prompts are run against model-specific negative keywords or LLM sanitization layers to guarantee compliance with platform content guidelines.
* **File Uploads:** Audio samples and fonts are scanned by an antivirus pipeline (ClamAV container) to prevent malicious executable injection.

## 5. Security Headers & CORS
* Cross-Origin Resource Sharing (CORS) is explicitly configured to accept requests only from recognized frontend URLs.
* Security headers applied to gateway responses:
  ```http
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline';
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  ```
