from typing import Dict, List

import numpy as np

from app.models.schemas import SimulationResults


def measure_dc_value(signal: List[float], time: List[float]) -> float:
    """Average of last 10% of signal (steady state)."""
    data = np.array(signal)
    n = max(1, len(data) // 10)
    return float(np.mean(data[-n:]))


def measure_ripple(signal: List[float], time: List[float]) -> float:
    """Peak-to-peak of last 50% of signal."""
    data = np.array(signal)
    n = max(1, len(data) // 2)
    tail = data[-n:]
    return float(np.max(tail) - np.min(tail))


def measure_rise_time(
    signal: List[float], time: List[float], low_pct: float = 0.1, high_pct: float = 0.9
) -> float:
    """Time from low_pct to high_pct of final value."""
    data = np.array(signal)
    t = np.array(time)

    final_value = float(np.mean(data[-max(1, len(data) // 10):]))
    initial_value = float(data[0])
    span = final_value - initial_value

    if abs(span) < 1e-12:
        return 0.0

    low_thresh = initial_value + low_pct * span
    high_thresh = initial_value + high_pct * span

    # Find first crossing of low threshold
    if span > 0:
        low_crossings = np.where(data >= low_thresh)[0]
        high_crossings = np.where(data >= high_thresh)[0]
    else:
        low_crossings = np.where(data <= low_thresh)[0]
        high_crossings = np.where(data <= high_thresh)[0]

    if len(low_crossings) == 0 or len(high_crossings) == 0:
        return 0.0

    t_low = _interpolate_crossing(t, data, low_crossings[0], low_thresh)
    t_high = _interpolate_crossing(t, data, high_crossings[0], high_thresh)

    return float(max(0.0, t_high - t_low))


def measure_fall_time(
    signal: List[float], time: List[float], low_pct: float = 0.1, high_pct: float = 0.9
) -> float:
    """Time from high_pct to low_pct of final value (falling edge)."""
    data = np.array(signal)
    t = np.array(time)

    # Find the peak and measure fall from there
    peak_idx = int(np.argmax(data))
    if peak_idx >= len(data) - 1:
        return 0.0

    # Use post-peak portion
    fall_data = data[peak_idx:]
    fall_time = t[peak_idx:]

    peak_val = float(fall_data[0])
    final_val = float(np.mean(fall_data[-max(1, len(fall_data) // 10):]))
    span = peak_val - final_val

    if abs(span) < 1e-12:
        return 0.0

    high_thresh = peak_val - (1 - high_pct) * span  # 90% from bottom = 10% from top
    low_thresh = peak_val - (1 - low_pct) * span    # 10% from bottom = 90% from top

    high_crossings = np.where(fall_data <= high_thresh)[0]
    low_crossings = np.where(fall_data <= low_thresh)[0]

    if len(high_crossings) == 0 or len(low_crossings) == 0:
        return 0.0

    t_high = _interpolate_crossing(fall_time, fall_data, high_crossings[0], high_thresh)
    t_low = _interpolate_crossing(fall_time, fall_data, low_crossings[0], low_thresh)

    return float(max(0.0, t_low - t_high))


def measure_overshoot(signal: List[float], time: List[float]) -> float:
    """(Peak - SteadyState) / SteadyState as percentage."""
    data = np.array(signal)
    n = max(1, len(data) // 10)
    steady_state = float(np.mean(data[-n:]))
    initial_value = float(data[0])

    if abs(steady_state - initial_value) < 1e-12:
        return 0.0

    # Determine direction of step
    if steady_state > initial_value:
        peak = float(np.max(data))
        overshoot = (peak - steady_state) / (steady_state - initial_value) * 100
    else:
        peak = float(np.min(data))
        overshoot = (steady_state - peak) / (initial_value - steady_state) * 100

    return float(max(0.0, overshoot))


def measure_frequency(signal: List[float], time: List[float]) -> float:
    """Dominant frequency using FFT."""
    data = np.array(signal)
    t = np.array(time)

    if len(data) < 4:
        return 0.0

    # Remove DC offset
    data = data - np.mean(data)

    # Check if signal has any AC content
    if np.max(np.abs(data)) < 1e-12:
        return 0.0

    # Compute sample rate from time array
    dt = np.mean(np.diff(t))
    if dt <= 0:
        return 0.0

    sample_rate = 1.0 / dt

    # Apply window to reduce spectral leakage
    window = np.hanning(len(data))
    windowed = data * window

    # FFT
    fft_vals = np.fft.rfft(windowed)
    fft_mag = np.abs(fft_vals)
    freqs = np.fft.rfftfreq(len(data), d=dt)

    # Ignore DC component (index 0)
    if len(fft_mag) > 1:
        fft_mag[0] = 0

    # Find dominant frequency
    peak_idx = int(np.argmax(fft_mag))
    if peak_idx == 0 or fft_mag[peak_idx] < 1e-12:
        return 0.0

    return float(freqs[peak_idx])


def measure_min(signal: List[float], time: List[float]) -> float:
    """Minimum value of the signal."""
    return float(np.min(signal))


def measure_max(signal: List[float], time: List[float]) -> float:
    """Maximum value of the signal."""
    return float(np.max(signal))


# --- Dispatcher ---

_MEASUREMENT_FUNCTIONS = {
    "dc_value": measure_dc_value,
    "ripple": measure_ripple,
    "rise_time": measure_rise_time,
    "fall_time": measure_fall_time,
    "overshoot": measure_overshoot,
    "frequency": measure_frequency,
    "min": measure_min,
    "max": measure_max,
}


def measure_signal(
    results: SimulationResults,
    signal_name: str,
    measurements: List[str],
) -> Dict[str, float]:
    """Run requested measurements on a signal from simulation results."""
    if signal_name not in results.signals:
        raise ValueError(
            f"Signal '{signal_name}' not found. "
            f"Available signals: {', '.join(results.signals.keys())}"
        )

    signal = results.signals[signal_name]
    time = results.time

    if not signal or not time:
        raise ValueError(f"Signal '{signal_name}' has no data")

    output: Dict[str, float] = {}

    for m in measurements:
        fn = _MEASUREMENT_FUNCTIONS.get(m)
        if fn is None:
            raise ValueError(
                f"Unknown measurement '{m}'. "
                f"Available: {', '.join(_MEASUREMENT_FUNCTIONS.keys())}"
            )
        output[m] = fn(signal, time)

    return output


def _interpolate_crossing(
    time: np.ndarray, data: np.ndarray, idx: int, threshold: float
) -> float:
    """Linearly interpolate the exact time a threshold is crossed."""
    if idx == 0:
        return float(time[0])

    # Linear interpolation between idx-1 and idx
    t0, t1 = float(time[idx - 1]), float(time[idx])
    v0, v1 = float(data[idx - 1]), float(data[idx])

    dv = v1 - v0
    if abs(dv) < 1e-15:
        return t0

    frac = (threshold - v0) / dv
    return t0 + frac * (t1 - t0)
