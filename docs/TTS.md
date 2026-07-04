# Text-To-Speech & Voice Cloning System Specification

This document details the audio generation architecture, voice cloning pipelines, formatting requirements, and local offline models for FilmAI Studio.

## 1. TTS Synthesis Engine
The Voice Engine Service uses a dual-engine layout designed to handle high-fidelity voice cloning alongside fast, programmatic dialogue generation.

```
       [ Dialogue Script Segment ]
                   |
                   v
        { Voice Engine Router }
          /                 \
         v                   v
  [ Cloud TTS API ]     [ Local TTS Model ]
  (ElevenLabs Voice)     (Coqui XTTS v2)
         \                   /
          v                 v
   [ Raw WAV Audio Stream - 24kHz Mono ]
                   |
                   v
    [ Audio Processing Pipeline ]
    (Normalization -> Noise Gate)
                   |
                   v
      [ Final Stored MP3 / AAC ]
```

## 2. Voice Cloning Pipeline
To clone a character's voice, creators upload clean audio files of the target speaker.

### 2.1 File Enrollment Requirements
* **Length:** Minimum 30 seconds of clean speech; 2-3 minutes recommended.
* **Format:** Uncompressed WAV or high-bitrate MP3/M4A.
* **Audio Cleanliness:** Background noise must be below -50dB. Silence gaps and overlapping voices must be trimmed.

### 2.2 Voice Profiling Sequence
1. **Upload:** User sends sample file through `/characters/{id}/voice-sample`.
2. **Analysis:** The service scans sample rate, SNR (Signal-to-Noise Ratio), and validates that the audio is clean.
3. **Extraction:** High-dimensional speaker embeddings are generated (represented as voice vector checkpoints).
4. **Storage:** Checkpoints are stored securely and associated with the character profile.

## 3. Phonetics, Emotion, and Accent Control
To inject emotional cues, dialogue strings can include metadata tags (similar to SSML but simplified for standard screenplay parsing):
* `[whispering]`: Lowers speech intensity.
* `[angry]`: Speeds up word delivery and increases volume variance.
* `[excited]`: Shifts pitch slightly upward.

Example parse conversion:
```json
{
  "dialogue": "I told you to lock the hatch!",
  "emotion_modifier": {
    "stability": 0.35,
    "similarity_boost": 0.85,
    "style": 0.45
  }
}
```

## 4. Audio Quality Standards
All generated dialogue files must be saved with the following parameters to ensure consistency during final FFmpeg timeline composition:
* **Format:** MPEG-4 Audio (.m4a) using AAC codec or PCM WAV.
* **Sample Rate:** 44,100 Hz (44.1 kHz) or 48,000 Hz.
* **Bit Depth:** 16-bit.
* **Channels:** Mono (dialogue track); stitched files are mixed down to Stereo (with audio positioning).
* **Audio Normalization:** Peak normalization set to -1.0 dBFS to prevent clipping during playback.
