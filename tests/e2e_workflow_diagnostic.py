import requests
import time
import sys

BASE_URL = "http://127.0.0.1:8000/api/v1"

def safe_print(message):
    try:
        print(message)
    except UnicodeEncodeError:
        enc = sys.stdout.encoding or 'utf-8'
        try:
            print(message.encode(enc, errors='replace').decode(enc))
        except Exception:
            print(repr(message))

def print_header(title):
    safe_print("\n" + "="*80)
    safe_print(f"  {title}")
    safe_print("="*80)

def main():
    print_header("FILMAI STUDIO ENTERPRISE: E2E WORKFLOW DIAGNOSTIC")
    
    # Initialize session
    session = requests.Session()
    
    # -------------------------------------------------------------------------
    # STEP 1: AUTHENTICATION & LOGIN
    # -------------------------------------------------------------------------
    safe_print("[1] Authenticating administrator account...")
    login_payload = {
        "email": "admin@filmai.local",
        "password": "Password123!"
    }
    try:
        res = session.post(f"{BASE_URL}/auth/login", json=login_payload)
        res.raise_for_status()
        auth_data = res.json()
        token = auth_data["access_token"]
        session.headers.update({"Authorization": f"Bearer {token}"})
        safe_print(f"    -> Auth success! Token received: {token[:20]}...")
    except Exception as e:
        safe_print(f"    -> ERROR: Failed to authenticate. Details: {e}")
        sys.exit(1)

    # -------------------------------------------------------------------------
    # STEP 2: WORKSPACE & PROJECT DISCOVERY
    # -------------------------------------------------------------------------
    safe_print("[2] Discovering workspaces & projects...")
    try:
        res = session.get(f"{BASE_URL}/projects")
        res.raise_for_status()
        projects = res.json()
        if not projects:
            safe_print("    -> ERROR: No active projects or workspaces loaded. Seeding required.")
            sys.exit(1)
        
        target_project = projects[0]
        project_id = target_project["id"]
        workspace_id = target_project["workspace_id"]
        safe_print(f"    -> Target Project found: '{target_project['name']}' (ID: {project_id})")
        safe_print(f"    -> Active Workspace ID: {workspace_id}")
    except Exception as e:
        safe_print(f"    -> ERROR: Failed to query projects. Details: {e}")
        sys.exit(1)

    # -------------------------------------------------------------------------
    # STEP 3: SUBTITLE UPLOAD & PARSING via Project Ingress
    # -------------------------------------------------------------------------
    safe_print("[3] Uploading and importing subtitle file stream...")
    srt_content = """1
00:00:01,000 --> 00:00:03,000
苏辰来到了修真界。

2
00:00:04,500 --> 00:00:07,000
突破金丹。
"""
    try:
        files = {
            "file": ("test_upload.srt", srt_content, "text/plain")
        }
        params = {
            "language_code": "zh-CN"
        }
        res = session.post(
            f"{BASE_URL}/subtitles/projects/{project_id}/subtitles/import", 
            files=files, 
            params=params
        )
        res.raise_for_status()
        subtitle_track = res.json()
        track_id = subtitle_track["track_id"]
        safe_print(f"    -> Subtitle uploaded! Track ID: {track_id} (Cues: {subtitle_track['cue_count']})")
    except Exception as e:
        safe_print(f"    -> ERROR: Failed to upload subtitle file. Details: {e}")
        sys.exit(1)

    # -------------------------------------------------------------------------
    # STEP 4: VERIFY Timed Cues Load
    # -------------------------------------------------------------------------
    safe_print("[4] Fetching timing cards and cues...")
    try:
        res = session.get(f"{BASE_URL}/subtitles/{track_id}/cues")
        res.raise_for_status()
        cues = res.json()
        safe_print(f"    -> Timing cues parsed: {len(cues)} segments loaded.")
        for idx, cue in enumerate(cues):
            safe_print(f"       Segment {idx + 1}: [{cue.get('start_time_ms')}ms -> {cue.get('end_time_ms')}ms] {cue.get('text')}")
    except Exception as e:
        safe_print(f"    -> ERROR: Failed to load cues. Details: {e}")
        sys.exit(1)

    # -------------------------------------------------------------------------
    # STEP 5: START BATCH TRANSLATION JOB
    # -------------------------------------------------------------------------
    safe_print("[5] Enqueuing AI translation batch job...")
    try:
        job_payload = {
            "subtitle_id": track_id,
            "workspace_id": workspace_id,
            "provider": "gemini",
            "prompt_profile": "cultivation"
        }
        res = session.post(f"{BASE_URL}/translation-jobs", json=job_payload)
        res.raise_for_status()
        job_data = res.json()
        job_id = job_data["id"]
        safe_print(f"    -> Job enqueued! ID: {job_id} (Status: {job_data['status']})")
        
        # Trigger execution
        res = session.post(f"{BASE_URL}/translation-jobs/{job_id}/start")
        res.raise_for_status()
        safe_print("    -> Background worker execution triggered.")
    except Exception as e:
        safe_print(f"    -> ERROR: Failed to enqueue/start job. Details: {e}")
        sys.exit(1)

    # -------------------------------------------------------------------------
    # STEP 6: POLL PROGRESS
    # -------------------------------------------------------------------------
    safe_print("[6] Polling background worker progress logs...")
    completed = False
    attempts = 15
    for attempt in range(attempts):
        time.sleep(1.0)
        try:
            res = session.get(f"{BASE_URL}/translation-jobs/{job_id}")
            res.raise_for_status()
            job_status = res.json()
            safe_print(f"    -> Check {attempt + 1}: Status: '{job_status['status']}', Progress: {job_status['progress']*100}%")
            if job_status["status"] in ["completed", "COMPLETED"]:
                completed = True
                break
            elif job_status["status"] in ["failed", "FAILED"]:
                safe_print("    -> ERROR: Job failed under worker execution.")
                sys.exit(1)
        except Exception as e:
            safe_print(f"    -> Check {attempt + 1} query failed: {e}")

    if not completed:
        safe_print("    -> ERROR: Job progress polling timed out.")
        sys.exit(1)

    # -------------------------------------------------------------------------
    # STEP 7: VERIFY TRANSLATION RESULTS
    # -------------------------------------------------------------------------
    safe_print("[7] Verifying translated Vietnamese cue persistence...")
    try:
        res = session.get(f"{BASE_URL}/subtitles/{track_id}/cues")
        res.raise_for_status()
        translated_cues = res.json()
        for idx, cue in enumerate(translated_cues):
            safe_print(f"       Segment {idx + 1}: Translated Text: '{cue.get('translated_text')}'")
            if not cue.get("translated_text"):
                safe_print("    -> ERROR: Translated field is empty!")
                sys.exit(1)
    except Exception as e:
        safe_print(f"    -> ERROR: Failed to verify cues. Details: {e}")
        sys.exit(1)

    # -------------------------------------------------------------------------
    # STEP 8: MANUAL CUE EDIT (PATCH)
    # -------------------------------------------------------------------------
    safe_print("[8] Simulating manual subtitle cue translation correction...")
    try:
        target_cue = translated_cues[0]
        cue_id = target_cue["id"]
        patch_payload = {
            "translated_text": "Tô Thần đã đi tới Tu Chân Giới (Manual Edit)"
        }
        res = session.patch(f"{BASE_URL}/subtitles/{track_id}/cues/{cue_id}", json=patch_payload)
        res.raise_for_status()
        safe_print("    -> Cue patch saved successfully.")
    except Exception as e:
        safe_print(f"    -> ERROR: Failed to edit cue. Details: {e}")
        sys.exit(1)

    # -------------------------------------------------------------------------
    # STEP 9: EXPORT SUBTITLES
    # -------------------------------------------------------------------------
    safe_print("[9] Compiling and exporting translated SRT file...")
    try:
        res = session.post(f"{BASE_URL}/subtitles/{track_id}/export?format=srt")
        res.raise_for_status()
        exported_text = res.text
        safe_print("    -> Export success! File contents retrieved:")
        safe_print("-" * 50)
        safe_print(exported_text.strip())
        safe_print("-" * 50)
        
        # Verify manual edit is in exported file
        if "Manual Edit" in exported_text:
            safe_print("    -> E2E WORKFLOW PERSISTENCE AUDIT: PASS!")
        else:
            safe_print("    -> ERROR: Manual changes not found in export contents.")
            sys.exit(1)
    except Exception as e:
        safe_print(f"    -> ERROR: Export verification failed. Details: {e}")
        sys.exit(1)

    print_header("DIAGNOSTIC TEST SUCCESS: ALL CHECKS PASSED")

if __name__ == "__main__":
    main()


