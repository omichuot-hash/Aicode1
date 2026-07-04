from fastapi import FastAPI, UploadFile, File, status
from services.voice-engine.diarization import diarization_engine

app = FastAPI(
    title="FilmAI Voice Sidecar Engine",
    description="Microservice managing Pyannote speaker diarization and voice cloning tasks.",
    version="1.0.0"
)

@app.get("/")
def root():
    return {
        "status": "healthy",
        "service": "FilmAI Voice Engine Sidecar"
    }

@app.post("/diarize", status_code=status.HTTP_200_OK)
async def diarize_audio_track(file: UploadFile = File(...)):
    """Segments audio file tracks and clusters them into speaker labels."""
    audio_bytes = await file.read()
    segments = diarization_engine.diarize_audio(audio_bytes)
    return {
        "status": "completed",
        "segments": segments
    }
