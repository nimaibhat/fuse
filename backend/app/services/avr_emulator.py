import asyncio
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

from app.config import SIMAVR_BRIDGE_PATH

# Arduino pin name -> (AVR port letter, pin number within port)
_PIN_MAP: Dict[str, Tuple[str, int]] = {
    "D0": ("D", 0), "D1": ("D", 1), "D2": ("D", 2), "D3": ("D", 3),
    "D4": ("D", 4), "D5": ("D", 5), "D6": ("D", 6), "D7": ("D", 7),
    "D8": ("B", 0), "D9": ("B", 1), "D10": ("B", 2), "D11": ("B", 3),
    "D12": ("B", 4), "D13": ("B", 5),
    "A0": ("C", 0), "A1": ("C", 1), "A2": ("C", 2),
    "A3": ("C", 3), "A4": ("C", 4), "A5": ("C", 5),
}

STARTUP_TIMEOUT = 5  # seconds
COMMAND_TIMEOUT = 10  # seconds


@dataclass
class PinEvent:
    port: str
    pin: int
    value: int
    cycle: int = 0


@dataclass
class AVRState:
    pin_states: Dict[str, int] = field(default_factory=dict)
    cycle_count: int = 0


class AVREmulator:
    """Async wrapper around the simavr_bridge subprocess."""

    def __init__(self, elf_path: str, mcu_type: str = "atmega328p"):
        self.elf_path = elf_path
        self.mcu_type = mcu_type
        self._process: Optional[asyncio.subprocess.Process] = None
        self.cycle_count: int = 0
        self.pin_states: Dict[str, int] = {name: 0 for name in _PIN_MAP}
        self.frequency: int = 16000000
        self._started = False

    async def start(self) -> None:
        """Launch the simavr bridge process and wait for READY."""
        self._process = await asyncio.create_subprocess_exec(
            SIMAVR_BRIDGE_PATH, self.elf_path,
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )

        # Wait for the READY line (skip simavr loader messages)
        text = ""
        while True:
            line = await asyncio.wait_for(
                self._process.stdout.readline(), timeout=STARTUP_TIMEOUT
            )
            if not line:
                stderr = await self._process.stderr.read()
                raise RuntimeError(
                    f"simavr_bridge exited unexpectedly: {stderr.decode()}"
                )
            text = line.decode().strip()
            if text.startswith("READY"):
                break

        parts = text.split()
        if len(parts) >= 3:
            self.frequency = int(parts[2])
        self._started = True

    async def step(self, cycles: int) -> List[PinEvent]:
        """Advance the AVR by N clock cycles. Returns pin change events."""
        self._ensure_running()
        events: List[PinEvent] = []

        await self._send(f"STEP {cycles}\n")

        while True:
            line = await asyncio.wait_for(
                self._process.stdout.readline(), timeout=COMMAND_TIMEOUT
            )
            text = line.decode().strip()
            if not text:
                continue

            if text.startswith("STEPPED"):
                break
            elif text.startswith("PIN_CHANGE"):
                event = self._parse_pin_change(text)
                if event:
                    events.append(event)
                    self._update_state(event)
            elif text.startswith("CPU_HALT"):
                break

        self.cycle_count += cycles
        return events

    async def step_us(self, microseconds: int) -> List[PinEvent]:
        """Advance the AVR by a number of microseconds."""
        cycles = int(microseconds * (self.frequency / 1_000_000))
        return await self.step(cycles)

    async def step_ms(self, milliseconds: int) -> List[PinEvent]:
        """Advance the AVR by a number of milliseconds."""
        cycles = int(milliseconds * (self.frequency / 1_000))
        return await self.step(cycles)

    async def read_pin(self, pin: str) -> int:
        """Read the current output state of an Arduino pin (0 or 1)."""
        self._ensure_running()
        port, pin_num = self._resolve_pin(pin)

        await self._send(f"READ_PIN {port} {pin_num}\n")

        line = await asyncio.wait_for(
            self._process.stdout.readline(), timeout=COMMAND_TIMEOUT
        )
        text = line.decode().strip()

        if text.startswith("PIN_VALUE"):
            parts = text.split()
            value = int(parts[3])
            self.pin_states[pin] = value
            return value

        raise RuntimeError(f"Unexpected response to READ_PIN: {text}")

    async def write_pin(self, pin: str, value: int) -> None:
        """Set an external input value on a pin (simulating circuit feedback)."""
        self._ensure_running()
        port, pin_num = self._resolve_pin(pin)

        await self._send(f"WRITE_PIN {port} {pin_num} {1 if value else 0}\n")

        line = await asyncio.wait_for(
            self._process.stdout.readline(), timeout=COMMAND_TIMEOUT
        )
        text = line.decode().strip()
        if not text.startswith("PIN_SET"):
            raise RuntimeError(f"Unexpected response to WRITE_PIN: {text}")

    async def write_adc(self, channel: int, value: int) -> None:
        """Set an ADC input value (0-1023) for the next analogRead call."""
        self._ensure_running()
        value = max(0, min(1023, value))

        await self._send(f"WRITE_ADC {channel} {value}\n")

        line = await asyncio.wait_for(
            self._process.stdout.readline(), timeout=COMMAND_TIMEOUT
        )
        text = line.decode().strip()
        if not text.startswith("ADC_SET"):
            raise RuntimeError(f"Unexpected response to WRITE_ADC: {text}")

    async def read_all_ports(self) -> Dict[str, int]:
        """Read raw port output registers (B, C, D) as byte values."""
        self._ensure_running()
        await self._send("READ_ALL\n")

        line = await asyncio.wait_for(
            self._process.stdout.readline(), timeout=COMMAND_TIMEOUT
        )
        text = line.decode().strip()

        if text.startswith("PORTS"):
            # "PORTS B=FF C=00 D=A0"
            ports: Dict[str, int] = {}
            for part in text.split()[1:]:
                key, val = part.split("=")
                ports[key] = int(val, 16)
            return ports

        raise RuntimeError(f"Unexpected response to READ_ALL: {text}")

    async def stop(self) -> None:
        """Shut down the emulator subprocess."""
        if self._process and self._process.returncode is None:
            try:
                await self._send("QUIT\n")
                await asyncio.wait_for(self._process.wait(), timeout=3)
            except (asyncio.TimeoutError, BrokenPipeError, OSError):
                self._process.kill()
                await self._process.wait()
        self._started = False

    @property
    def elapsed_us(self) -> float:
        """Elapsed simulated time in microseconds."""
        return self.cycle_count / (self.frequency / 1_000_000)

    @property
    def elapsed_ms(self) -> float:
        """Elapsed simulated time in milliseconds."""
        return self.cycle_count / (self.frequency / 1_000)

    def _ensure_running(self) -> None:
        if not self._started or self._process is None:
            raise RuntimeError("Emulator not started. Call start() first.")
        if self._process.returncode is not None:
            raise RuntimeError(
                f"Emulator process exited with code {self._process.returncode}"
            )

    async def _send(self, cmd: str) -> None:
        self._process.stdin.write(cmd.encode())
        await self._process.stdin.drain()

    def _resolve_pin(self, pin: str) -> Tuple[str, int]:
        if pin not in _PIN_MAP:
            raise ValueError(f"Unknown pin: {pin}. Valid: {list(_PIN_MAP.keys())}")
        return _PIN_MAP[pin]

    def _parse_pin_change(self, text: str) -> Optional[PinEvent]:
        # "PIN_CHANGE B 5 1"
        parts = text.split()
        if len(parts) >= 4:
            return PinEvent(
                port=parts[1], pin=int(parts[2]), value=int(parts[3]),
                cycle=self.cycle_count,
            )
        return None

    def _update_state(self, event: PinEvent) -> None:
        # Reverse-map port/pin to Arduino name
        for name, (port, pin_num) in _PIN_MAP.items():
            if port == event.port and pin_num == event.pin:
                self.pin_states[name] = event.value
                break
