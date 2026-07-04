import math
from typing import Dict

def normalize_peaks(amplitude_samples: list, target_peak_db: float = -1.0) -> list:
    """
    Simulates peak normalization of audio sample arrays to a target peak decibel limit.
    """
    if not amplitude_samples:
        return []
        
    # Convert decibels to absolute amplitude target
    target_amplitude = 10 ** (target_peak_db / 20.0)
    
    # Locate active peak amplitude value
    current_peak = max(abs(sample) for sample in amplitude_samples)
    if current_peak == 0.0:
        return amplitude_samples
        
    gain_multiplier = target_amplitude / current_peak
    
    # Scale all samples to hit the target normalized peak
    return [sample * gain_multiplier for sample in amplitude_samples]

def check_loudness_constraints(amplitude_samples: list, target_lufs: float = -14.0) -> Dict:
    """
    Validates dynamic loudness specifications (LUFS indicator metrics).
    """
    if not amplitude_samples:
        return {"lufs": -99.0, "is_compliant": False}
        
    # Standard Root-Mean-Square (RMS) conversion to simulate loudness metrics
    square_sum = sum(s ** 2 for s in amplitude_samples)
    mean_square = square_sum / len(amplitude_samples)
    rms = math.sqrt(mean_square)
    
    # Convert absolute RMS amplitude values to DB scale
    if rms == 0:
        lufs = -99.0
    else:
        lufs = 20.0 * math.log10(rms)
        
    return {
        "lufs": round(lufs, 2),
        "is_compliant": -16.0 <= lufs <= -12.0
    }

def generate_mock_tts_wav(text: str, speed: float = 1.0) -> Dict:
    """
    Mocks a dialogue synthesizer rendering audio references and duration estimates.
    """
    word_count = len(text.split())
    # Estimate duration: average speaking rate of 130 words per minute (approx 2.1 words per second)
    base_duration = word_count / 2.1
    duration = base_duration / speed # speed adjusts speech rate
    
    # Generate mock sample array
    mock_samples = [math.sin(i * 0.1) * 0.5 for i in range(1000)]
    normalized = normalize_peaks(mock_samples)
    loudness = check_loudness_constraints(normalized)
    
    return {
        "file_url": f"/storage/audio/tts_mock_{math.floor(duration * 10)}.wav",
        "duration_seconds": round(duration, 2),
        "loudness_metrics": loudness
    }
