# Module Specification: Neural Lip Sync (LIP_SYNC)

## 1. Purpose
Modifies visual actor mouth movements in target video clips to match the timing and phonemes of synthesized audio dialogue tracks.

## 2. Features
* Neural mouth reconstruction (integrates Wav2Lip / SadTalker models).
* Automated face mesh detection and facial crop alignment.
* Edge blending and color masking (prevents visual blurring around borders).
* Before/After comparison viewer.

## 3. User Flow
1. User selects a video clip on the canvas timeline and chooses a dialogue track.
2. User selects the "Apply Lip Sync" option.
3. System aligns target face frames to match audio phonemes.
4. Backend runs reconstruction tasks and outputs a new video clip.
5. User previews the synced mouth motions side-by-side with the original video.

## 4. UI Components
* **Lip Sync Selector Panel:** Interface to associate dialogue tracks to character face targets.
* **Comparison Split View:** Double media viewer layout displaying original vs synced output clips.
* **Advanced Blending Sliders:** Configuration settings for mask feathering and resolution limits.

## 5. Database Tables
* `video_assets`: Records relationships between source, dialogue, and lip-synced video files.
* `characters`: Maps facial references to voice cloning assets.

## 6. API Endpoints
* **POST** `/api/v1/video-assets/{id}/lipsync` (initiates lip sync jobs).
* **GET** `/api/v1/video-assets/{id}/lipsync/status` (fetches rendering job progress).

## 7. AI Workflow
* **Face Mesh Extraction (MediaPipe):** Scrapes face landmarks to guide masking layers.
* **Mouth Synthesis Model:** Reconstructs lip layouts to match audio waveforms.
* **Temporal Blending:** Resolves frame rate changes to reduce stuttering between original and synced video boundaries.

## 8. Background Jobs
* **Face Alignment Task:** Background worker locating faces and extracting image coordinates.
* **Lip Sync Generator:** GPU worker running image generation and rendering processes.

## 9. Future Scalability
* High-definition face swap pipeline integration, replacing static neural outputs with neural face mesh layers.
