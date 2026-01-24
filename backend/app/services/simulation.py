import asyncio
import os
import shutil
import struct
import tempfile
from typing import Optional, Tuple

import numpy as np

from app.config import NGSPICE_PATH
from app.models.schemas import (
    SchematicData,
    SimulateResponse,
    SimulationResults,
)
from app.services.netlist import generate_netlist
from app.services.measurements import measure_signal


class SimulationError(Exception):
    """Base error for simulation failures."""
    pass


class NetlistError(SimulationError):
    """Netlist generation or syntax error."""
    pass


class ConvergenceError(SimulationError):
    """ngspice failed to converge."""
    pass


class TimeoutError(SimulationError):
    """Simulation exceeded time limit."""
    pass


class NgspiceNotFoundError(SimulationError):
    """ngspice binary not found."""
    pass


def _check_ngspice() -> str:
    """Verify ngspice is available. Returns resolved path."""
    path = NGSPICE_PATH
    if os.path.isfile(path) and os.access(path, os.X_OK):
        return path
    # Try finding in PATH
    resolved = shutil.which("ngspice")
    if resolved:
        return resolved
    raise NgspiceNotFoundError(
        f"ngspice not found at '{path}' and not in PATH. "
        "Install ngspice or set NGSPICE_PATH in .env"
    )


async def run_simulation(
    netlist: str, timeout: int = 30
) -> Tuple[str, Optional[str]]:
    """
    Runs ngspice on the netlist.

    Returns: (raw_file_path, error_message)
    - On success: (path_to_raw_file, None)
    - On failure: ("", error_description)
    """
    ngspice = _check_ngspice()

    tmpdir = tempfile.mkdtemp(prefix="fuse_sim_")
    netlist_path = os.path.join(tmpdir, "circuit.cir")
    raw_path = os.path.join(tmpdir, "output.raw")

    try:
        with open(netlist_path, "w") as f:
            f.write(netlist)

        proc = await asyncio.create_subprocess_exec(
            ngspice, "-b", "-r", raw_path, netlist_path,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            cwd=tmpdir,
        )

        try:
            stdout, stderr = await asyncio.wait_for(
                proc.communicate(), timeout=timeout
            )
        except asyncio.TimeoutError:
            proc.kill()
            await proc.communicate()
            raise TimeoutError(
                f"Simulation timed out after {timeout}s. "
                "Try reducing stop_time or simplifying the circuit."
            )

        stdout_str = stdout.decode(errors="replace")
        stderr_str = stderr.decode(errors="replace")

        # Parse ngspice output for errors
        error = _parse_ngspice_errors(stdout_str, stderr_str, proc.returncode)
        if error:
            return "", error

        if not os.path.exists(raw_path):
            return "", _extract_error_detail(stdout_str, stderr_str)

        return raw_path, None

    except (TimeoutError, NgspiceNotFoundError):
        raise
    except Exception as e:
        return "", f"Unexpected error: {str(e)}"


def _parse_ngspice_errors(
    stdout: str, stderr: str, returncode: int | None
) -> Optional[str]:
    """Parse ngspice output for known error patterns."""
    combined = stdout + "\n" + stderr

    # Convergence failure
    convergence_patterns = [
        "doAnalyses: TRAN:  Timestep too small",
        "singular matrix",
        "no convergence",
        "iteration limit reached",
        "Transient solution failed",
    ]
    for pattern in convergence_patterns:
        if pattern.lower() in combined.lower():
            return (
                f"Convergence failure: {pattern}. "
                "Try adjusting component values, adding initial conditions, "
                "or increasing the time step."
            )

    # Syntax / netlist errors
    syntax_patterns = [
        "Error:",
        "unknown subckt",
        "unresolved",
        "no such device",
        "bad parameters",
        "undefined model",
    ]
    for pattern in syntax_patterns:
        if pattern.lower() in combined.lower():
            # Extract the specific error line
            for line in combined.split("\n"):
                if pattern.lower() in line.lower():
                    return f"Netlist error: {line.strip()}"

    if returncode and returncode != 0:
        # Find the most informative error line
        error_lines = [
            l.strip() for l in combined.split("\n")
            if l.strip() and any(
                kw in l.lower()
                for kw in ["error", "fatal", "abort", "fail"]
            )
        ]
        if error_lines:
            return f"ngspice error: {error_lines[0]}"
        return f"ngspice exited with code {returncode}"

    return None


def _extract_error_detail(stdout: str, stderr: str) -> str:
    """Extract a useful error message when no raw file is produced."""
    combined = stdout + "\n" + stderr
    for line in combined.split("\n"):
        line = line.strip()
        if line and any(kw in line.lower() for kw in ["error", "fatal", "fail", "cannot"]):
            return f"Simulation failed: {line}"
    return "Simulation produced no output. Check the netlist for errors."


def parse_raw_file(raw_path: str) -> SimulationResults:
    """
    Parse ngspice binary .raw file into SimulationResults.

    ngspice raw binary format:
    - ASCII header with metadata (variable names, counts, flags)
    - Binary data block with double-precision floats
    """
    with open(raw_path, "rb") as f:
        content = f.read()

    # Split header from binary data
    binary_marker = b"Binary:\n"
    marker_pos = content.find(binary_marker)

    if marker_pos == -1:
        # Try ASCII format
        return _parse_ascii_raw(content.decode(errors="replace"))

    header = content[:marker_pos].decode(errors="replace")
    binary_data = content[marker_pos + len(binary_marker):]

    # Parse header fields
    num_variables = 0
    num_points = 0
    is_complex = False
    is_real = False
    variables: list[tuple[int, str, str]] = []  # (index, name, type)

    in_variables_section = False

    for line in header.split("\n"):
        stripped = line.strip()

        if stripped.startswith("No. Variables:"):
            num_variables = int(stripped.split(":")[1].strip())
        elif stripped.startswith("No. Points:"):
            num_points = int(stripped.split(":")[1].strip())
        elif stripped.startswith("Flags:"):
            flags = stripped.split(":")[1].strip().lower()
            is_complex = "complex" in flags
            is_real = "real" in flags
        elif stripped == "Variables:":
            in_variables_section = True
        elif stripped == "Binary:" or stripped == "Values:":
            in_variables_section = False
        elif in_variables_section and stripped:
            parts = stripped.split()
            if len(parts) >= 3:
                idx = int(parts[0])
                name = parts[1]
                var_type = parts[2]
                variables.append((idx, name, var_type))

    if not variables or num_points == 0:
        raise SimulationError("Failed to parse raw file header")

    # Parse binary data
    if is_complex:
        bytes_per_value = 16  # 2 doubles (real + imag)
    else:
        bytes_per_value = 8  # 1 double

    point_size = num_variables * bytes_per_value
    expected_size = num_points * point_size

    if len(binary_data) < expected_size:
        raise SimulationError(
            f"Raw file truncated: expected {expected_size} bytes, got {len(binary_data)}"
        )

    # Read into numpy array for efficiency
    if is_complex:
        # Read as pairs of doubles, take real part
        raw_array = np.frombuffer(
            binary_data[:expected_size],
            dtype=np.float64
        ).reshape(num_points, num_variables * 2)
        # Take every other column (real parts)
        data_array = raw_array[:, 0::2]
    else:
        data_array = np.frombuffer(
            binary_data[:expected_size],
            dtype=np.float64
        ).reshape(num_points, num_variables)

    # Build result
    signals: dict[str, list[float]] = {}
    time_data: list[float] = []

    for idx, name, var_type in variables:
        column = data_array[:, idx].tolist()
        if idx == 0:
            # First variable is the sweep (time, frequency, or voltage)
            time_data = column
        else:
            signals[name] = column

    return SimulationResults(time=time_data, signals=signals)


def _parse_ascii_raw(content: str) -> SimulationResults:
    """Fallback parser for ASCII-format raw files."""
    lines = content.split("\n")
    variables: list[str] = []
    num_variables = 0
    data_start = -1
    in_variables = False

    for i, line in enumerate(lines):
        stripped = line.strip()
        if stripped.startswith("No. Variables:"):
            num_variables = int(stripped.split(":")[1].strip())
        elif stripped == "Variables:":
            in_variables = True
        elif in_variables:
            if stripped == "Values:" or stripped == "Binary:":
                in_variables = False
                if stripped == "Values:":
                    data_start = i + 1
            else:
                parts = stripped.split()
                if len(parts) >= 2:
                    variables.append(parts[1])
        elif stripped == "Values:":
            data_start = i + 1

    if data_start < 0 or not variables:
        raise SimulationError("Failed to parse ASCII raw file")

    # Parse value blocks
    columns: dict[str, list[float]] = {v: [] for v in variables}
    current_point: list[float] = []

    for line in lines[data_start:]:
        stripped = line.strip()
        if not stripped:
            continue

        parts = stripped.split()

        # New point starts with index number
        if len(parts) == 2 and parts[0].isdigit():
            if current_point and len(current_point) == len(variables):
                for j, var in enumerate(variables):
                    columns[var].append(current_point[j])
            current_point = [float(parts[1])]
        elif len(parts) == 1:
            try:
                current_point.append(float(parts[0]))
            except ValueError:
                continue

    # Flush last point
    if current_point and len(current_point) == len(variables):
        for j, var in enumerate(variables):
            columns[var].append(current_point[j])

    # First variable is sweep
    time_var = variables[0]
    time_data = columns.pop(time_var, [])

    return SimulationResults(time=time_data, signals=columns)


async def simulate_schematic(
    schematic: SchematicData,
    analysis: str = "transient",
    params: dict | None = None,
) -> SimulateResponse:
    """
    Full simulation pipeline: schematic -> netlist -> simulate -> parse -> measure.
    """
    params = params or {}

    # 1. Generate netlist
    netlist, warnings, errors = generate_netlist(schematic, analysis, params)

    if errors:
        return SimulateResponse(
            status="error",
            netlist=netlist,
            error="; ".join(errors),
        )

    # 2. Run simulation
    try:
        raw_path, sim_error = await run_simulation(netlist)
    except NgspiceNotFoundError as e:
        return SimulateResponse(status="error", netlist=netlist, error=str(e))
    except TimeoutError as e:
        return SimulateResponse(status="error", netlist=netlist, error=str(e))

    if sim_error:
        return SimulateResponse(status="error", netlist=netlist, error=sim_error)

    # 3. Parse results
    try:
        results = parse_raw_file(raw_path)
    except SimulationError as e:
        return SimulateResponse(status="error", netlist=netlist, error=str(e))
    except Exception as e:
        return SimulateResponse(
            status="error", netlist=netlist, error=f"Failed to parse results: {e}"
        )
    finally:
        # Clean up temp directory
        tmpdir = os.path.dirname(raw_path)
        if tmpdir and os.path.exists(tmpdir):
            shutil.rmtree(tmpdir, ignore_errors=True)

    # 4. Auto-measure key signals
    measurements: dict[str, float] = {}
    if results.signals:
        first_signal = next(iter(results.signals))
        try:
            measurements = measure_signal(
                results, first_signal, ["max", "min", "dc_value"]
            )
        except Exception:
            pass  # Non-critical, skip if measurement fails

    return SimulateResponse(
        status="completed",
        netlist=netlist,
        results=results,
        measurements=measurements,
    )
