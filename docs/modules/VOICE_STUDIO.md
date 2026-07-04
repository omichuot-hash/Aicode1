# Module Specification: Voice Studio (VOICE_STUDIO)

## 1. Purpose
Provides the design interface for configuring character voices, fine-tuning emotional delivery metrics, and managing voice profiles.

## 2. Features
* Voice profile catalog (browsing, previewing, and selecting presets).
* Emotional modifiers (adjusting stability, style intensity, and similarity limits).
* Dialogue audition player (testing audio renderings before committing to the script).
* Voice styling presets (saving emotional configurations under tags like 'whispering', 'screaming', 'crying').

## 3. User Flow
1. User enters Voice Studio and selects a character.
2. User browses default presets or selects custom cloned voiceprints.
3. User adjusts emotional and style sliders (e.g. increases stability, lowers speed).
4. User types test dialogue and clicks "Audition".
5. User commits configuration to save parameters to the character profile.

## 4. UI Components
* **Voice Preset Grid:** Browse cards showcasing voice signatures, accent tags, and recommended genders.
* **Tuning Console:** Group of sliders for voice stability, style boost, and speed parameters.
* **Audition Player Widget:** Audio player component with text input field.

## 5. Database Tables
* `characters`: Saves style parameters, pitch, and voice preset ID.
* `audio_tracks`: Caches audition clips.

## 6. API Endpoints
* **GET** `/api/v1/voices` (list of available presets and custom clones).
* **POST** `/api/v1/voices/audition` (generate temporary audition audio).
* **PUT** `/api/v1/characters/{id}/voice` (assign voice settings to character).

## 7. AI Workflow
* **TTS Parameter Injection:** Integrates emotional weights directly into autoregressive TTS synthesis runs.

## 8. Background Jobs
* **Audition Audio Generator:** Enqueues fast, high-priority TTS requests to the realtime queue.
* **Cache Clean Up:** Daily task cleaning up temp audition WAV audio files from storage.

## 9. Future Scalability
* Multi-speaker dialog synthesis matching vocal characteristics to screenplay dialogue contexts automatically.
