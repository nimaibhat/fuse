import asyncio
import re
from dataclasses import dataclass, field
from typing import Dict, List, Optional

from app.models.schemas import CoSimResults, SchematicData
from app.services.avr_emulator import AVREmulator
from app.services.netlist import NetlistWithMCU, generate_netlist_with_mcu
from app.services.simulation import parse_raw_file, run_simulation


@dataclass
class CoSimConfig:
    duration_ms: int = 1000
    timestep_us: int = 1
    clock_speed: int = 16_000_000  # 16 MHz


class CoSimBridge:
    """Synchronizes simavr (AVR emulator) with ngspice (analog simulation).

    Strategy (batch mode):
      1. Run AVR emulator for the full duration, recording GPIO output transitions.
      2. Convert recorded transitions into PWL (piecewise-linear) voltage sources.
      3. Run ngspice once with the PWL-driven netlist.
      4. Merge digital pin traces with analog simulation results.
    """

    def __init__(
        self,
        elf_path: str,
        schematic: SchematicData,
        config: Optional[CoSimConfig] = None,
    ):
        self.elf_path = elf_path
        self.schematic = schematic
        self.config = config or CoSimConfig()

        self.avr: Optional[AVREmulator] = None
        self.netlist_info: Optional[NetlistWithMCU] = None

        # Recorded results
        self.time_points: List[float] = []
        self.pin_traces: Dict[str, List[float]] = {}
        self.analog_traces: Dict[str, List[float]] = {}

    async def run(self) -> CoSimResults:
        """Run the full co-simulation and return merged results."""

        # Step 1: Generate MCU-aware netlist
        self.netlist_info = generate_netlist_with_mcu(
            self.schematic,
            analysis="transient",
            params={
                "stop_time": f"{self.config.duration_ms}ms",
                "step": f"{self.config.timestep_us}us",
            },
        )

        if self.netlist_info.errors:
            return CoSimResults(
                time=[],
                pin_states={},
                analog_signals={},
                measurements={"error_count": float(len(self.netlist_info.errors))},
            )

        # Step 2: Run AVR emulator and collect pin transitions
        self.avr = AVREmulator(self.elf_path)
        try:
            await self.avr.start()
            await self._run_avr_phase()
        finally:
            await self.avr.stop()

        # Step 3: Build netlist with PWL sources from collected traces
        final_netlist = self._build_pwl_netlist()

        # Step 4: Run ngspice
        raw_path, sim_error = await run_simulation(final_netlist)

        if sim_error:
            # Return AVR-only results if ngspice fails
            return CoSimResults(
                time=self.time_points,
                pin_states=self.pin_traces,
                analog_signals={},
                measurements=self._calculate_measurements(),
            )

        # Step 5: Parse ngspice output and merge
        try:
            spice_results = parse_raw_file(raw_path)
            self.analog_traces = spice_results.signals
        except Exception:
            self.analog_traces = {}

        return CoSimResults(
            time=self.time_points,
            pin_states=self.pin_traces,
            analog_signals=self.analog_traces,
            measurements=self._calculate_measurements(),
        )

    async def _run_avr_phase(self) -> None:
        """Run the AVR emulator for the configured duration, sampling pin states."""
        cycles_per_step = int(
            self.config.clock_speed * self.config.timestep_us / 1_000_000
        )
        total_steps = int(self.config.duration_ms * 1000 / self.config.timestep_us)

        # Initialize trace buffers
        all_pins = list(self.netlist_info.mcu_output_pins.keys()) + list(
            self.netlist_info.mcu_input_pins.keys()
        )
        for pin in all_pins:
            self.pin_traces[pin] = []

        current_time_us = 0

        for step in range(total_steps):
            # Advance AVR
            await self.avr.step(cycles_per_step)

            # Sample output pin states
            time_s = current_time_us / 1_000_000.0
            self.time_points.append(time_s)

            for pin in self.netlist_info.mcu_output_pins:
                value = await self.avr.read_pin(pin)
                self.pin_traces[pin].append(5.0 if value else 0.0)

            # Input pins: record 0 for now (ngspice will provide actual values)
            for pin in self.netlist_info.mcu_input_pins:
                self.pin_traces[pin].append(0.0)

            current_time_us += self.config.timestep_us

    def _build_pwl_netlist(self) -> str:
        """Replace placeholder DC sources with PWL sources from recorded pin traces."""
        netlist = self.netlist_info.netlist

        for pin, node in self.netlist_info.mcu_output_pins.items():
            # Remove the placeholder DC source line
            pattern = rf"^V_{re.escape(pin)}\s+{re.escape(node)}\s+0\s+DC\s+0\s*$"
            netlist = re.sub(pattern, "", netlist, flags=re.MULTILINE)

            # Build compressed PWL: only emit points where value changes
            history = self.pin_traces.get(pin, [])
            pwl_points = self._compress_to_pwl(history)

            if not pwl_points:
                # Pin never changed; use DC 0
                pwl_line = f"V_{pin} {node} 0 DC 0"
            else:
                pwl_str = "\n+  ".join(pwl_points)
                pwl_line = f"V_{pin} {node} 0 PWL(\n+  {pwl_str})"

            # Insert before .tran
            netlist = netlist.replace(".tran", f"{pwl_line}\n\n.tran", 1)

        return netlist

    def _compress_to_pwl(self, history: List[float]) -> List[str]:
        """Convert a per-timestep trace into compressed PWL points.

        Only records transitions (value changes), adding points just before
        and at the transition for clean edges.
        """
        if not history:
            return []

        points: List[str] = []
        last_value = history[0]
        timestep_us = self.config.timestep_us

        # Always start with t=0
        points.append(f"0us {last_value}V")

        for i, value in enumerate(history[1:], start=1):
            if value != last_value:
                time_us = i * timestep_us
                # Point just before transition (hold previous value)
                pre_time_us = time_us - 1 if time_us > 0 else 0
                if pre_time_us > 0:
                    points.append(f"{pre_time_us}us {last_value}V")
                # Transition point
                points.append(f"{time_us}us {value}V")
                last_value = value

        # Always end with final time
        total_us = len(history) * timestep_us
        points.append(f"{total_us}us {last_value}V")

        return points

    def _calculate_measurements(self) -> Dict[str, float]:
        """Derive useful measurements from the recorded traces."""
        measurements: Dict[str, float] = {}

        for pin, trace in self.pin_traces.items():
            if not trace or pin not in self.netlist_info.mcu_output_pins:
                continue

            # Count transitions
            toggles = sum(
                1 for i in range(1, len(trace)) if trace[i] != trace[i - 1]
            )

            if toggles > 0 and len(self.time_points) >= 2:
                duration_s = self.time_points[-1] - self.time_points[0]
                if duration_s > 0:
                    freq = toggles / (2.0 * duration_s)
                    measurements[f"{pin}_frequency_hz"] = freq
                    measurements[f"{pin}_period_ms"] = 1000.0 / freq if freq > 0 else 0

            # Duty cycle (fraction of time pin is HIGH)
            high_count = sum(1 for v in trace if v > 2.5)
            measurements[f"{pin}_duty_cycle"] = high_count / len(trace) if trace else 0

        measurements["duration_ms"] = float(self.config.duration_ms)
        measurements["timestep_us"] = float(self.config.timestep_us)
        measurements["total_samples"] = float(len(self.time_points))

        return measurements


async def run_cosimulation(
    elf_path: str,
    schematic: SchematicData,
    duration_ms: int = 1000,
    timestep_us: int = 1,
) -> CoSimResults:
    """Convenience function to run a co-simulation."""
    config = CoSimConfig(duration_ms=duration_ms, timestep_us=timestep_us)
    bridge = CoSimBridge(elf_path, schematic, config)
    return await bridge.run()
