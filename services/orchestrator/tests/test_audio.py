from services.orchestrator import audio_processor

def test_normalize_peaks():
    # Amplitude list with peak at 2.0
    samples = [-0.5, 0.0, 1.0, -2.0, 1.5]
    
    # Target peak decibels: -1.0 dB -> ~0.891 absolute amplitude
    normalized = audio_processor.normalize_peaks(samples, target_peak_db=-1.0)
    
    # Verify new peak matches target amplitude scale
    target_amplitude = 10 ** (-1.0 / 20.0)
    new_peak = max(abs(s) for s in normalized)
    
    assert round(new_peak, 4) == round(target_amplitude, 4)

def test_loudness_constraints():
    # Normal complying samples
    samples_compliant = [0.2] * 100
    metrics = audio_processor.check_loudness_constraints(samples_compliant)
    
    assert metrics["is_compliant"] is True
    
    # Quiet samples (too low, should fail LUFS range checks)
    samples_quiet = [0.001] * 100
    metrics_quiet = audio_processor.check_loudness_constraints(samples_quiet)
    
    assert metrics_quiet["is_compliant"] is False
