# Module Specification: Voice Cloning (VOICE_CLONE)

## 1. Purpose
Provides secure speaker enrollment, voice print extraction, biometric consent verification, and custom model packaging.

## 2. Features
* Multi-sample vocal enrollment (user uploads 1-3 training clips).
* Automated sample validation (verifying SNR, duration, and sampling rate constraints).
* Biometric consent validation (matching voice prints to verification statements).
* AudioSeal watermarking (embedding unique tracking markers directly in audio files).

## 3. User Flow
1. User creates a new custom voice profile.
2. User uploads speaker voice samples.
3. User uploads or records the verification statement: *"I consent to FilmAI Studio generating cloned copies of my voice."*
4. System validates the vocal match, extracts identity embeddings, and packages them as an authorized clone.

## 4. UI Components
* **Drop Zone:** Custom file drop interface accepting WAV, MP3, and M4A formats.
* **Enrollment Checklist:** Status indicators showing clip length, sample rate status, and background noise levels.
* **Recording Studio Modal:** Integrated audio capture tool to record verification statement.

## 5. Database Tables
* `characters`: References voice signatures.
* `voice_enrollments`: Tracks raw voice samples, biometric hash codes, and consent verification statuses.

## 6. API Endpoints
* **POST** `/characters/{id}/voice-sample` (upload speaker training files).
* **POST** `/characters/{id}/clone/verify` (upload and run consent matching checks).
* **DELETE** `/characters/{id}/voice-sample/{sample_id}` (remove training file).

## 7. AI Workflow
* **Vocal Extraction (Demucs):** Splits vocals from background noise.
* **Biometric Comparison:** Evaluates cosine similarity of speaker embeddings between verification statement and sample files.
* **Latent Extraction:** Extracts speaker identity tensors to guide the TTS engine during synthesis.

## 8. Background Jobs
* **Vocal Separator Task:** Celery task running audio separation processes.
* **Voice print Trainer:** Creates speaker vectors and caches profiles.

## 9. Future Scalability
* High-performance fine-tuning tasks (RVC / SoVITS models) executed as spot instance background worker routines.
