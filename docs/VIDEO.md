# Video Generation & Stitching Specification

This document details the video generation pipelines, camera movement parameters, FFmpeg composition filters, and codec standards for FilmAI Studio.

## 1. Video Clip Generation
The Video Synthesis Service takes visual descriptions from the Storyboard Agent and outputs high-quality, continuous video clips.

### Style Consistency Constraints
To prevent character and background design drift across consecutive scenes, we use:
* **Reference Frames:** Feeding the previously generated clip's final frame as an image prompt input for the next clip.
* **Style Prompts:** Enforcing consistent prompt prefixes (e.g. `Cinematic, 35mm lens, corporate style, high-end color grading`).

## 2. Dynamic Camera Controls
Storyboard prompt configurations allow users to request dynamic motions, which are translated into API parameters (e.g. Runway or Stable Video Diffusion parameters):
* **Pan:** `camera_pan: -5.0` to `5.0` (Horizontal movement).
* **Tilt:** `camera_tilt: -5.0` to `5.0` (Vertical movement).
* **Zoom:** `camera_zoom: 0.5` to `2.0` (Lens extension).
* **Roll:** `camera_roll: -5.0` to `5.0` (Rotational angle).

## 3. Timeline Composition & Stitching Engine
The core rendering worker uses an **FFmpeg** processing loop to join assets:

```
[ Clip 1 (MP4) ] --->\
[ Clip 2 (MP4) ] ---> \
[ Audio 1 (M4A) ] ---> ===> [ FFmpeg Stitching Engine ] ===> [ Final Movie (MP4) ]
[ Audio 2 (M4A) ] ---> /
[ Background BGM ] ->/
```

### FFmpeg Stitching Command Example
```bash
ffmpeg -f concat -safe 0 -i clips_list.txt -i bg_music.mp3 \
  -filter_complex "[0:a][1:a]amix=inputs=2:duration=first[aout]" \
  -map 0:v -map "[aout]" -c:v libx264 -crf 18 -preset medium -c:a aac -b:a 192k output.mp4
```

## 4. Video Specifications

### Aspect Ratios
* **Widescreen Cinematic (16:9):** `1920x1080` (Primary default) or `3840x2160` (4K UHD).
* **Vertical / Social (9:16):** `1080x1920` (Optimized for Reels/TikToks).
* **Square (1:1):** `1080x1080` (Optimized for social posts).

### Target Codecs
* **Container:** MP4 (.mp4).
* **Video Codec:** H.264 (AVC) for maximum device compatibility; H.265 (HEVC) option for optimized file sizes.
* **Audio Codec:** AAC-LC.
* **Frame Rate:** Constant 24 FPS (Cinematic standard) or 30 FPS.
