import asyncio
import re
import tempfile
from pathlib import Path
from typing import List, Tuple

from app.config import (
    ARDUINO_CORE_PATH,
    ARDUINO_LIB_PATH,
    ARDUINO_VARIANT_PATH,
    AVR_GCC_PATH,
)
from app.models.schemas import CompileResponse

MCU_FLAGS = {
    "atmega328p": {
        "mmcu": "atmega328p",
        "f_cpu": "16000000UL",
    },
}

COMPILE_TIMEOUT = 30  # seconds


def _parse_gcc_output(stderr: str) -> Tuple[List[str], List[str]]:
    """Parse avr-gcc stderr into errors and warnings."""
    errors: List[str] = []
    warnings: List[str] = []

    for line in stderr.splitlines():
        line = line.strip()
        if not line:
            continue
        # Replace temp paths with generic "sketch.cpp" for readability
        line = re.sub(r"/tmp/[^/]+/", "", line)
        if ": error:" in line:
            errors.append(line)
        elif ": warning:" in line:
            warnings.append(line)
        elif "undefined reference" in line:
            errors.append(line)
        elif errors:
            # Continuation line for previous error (e.g. caret/context)
            errors[-1] += "\n" + line
        elif warnings:
            warnings[-1] += "\n" + line

    return errors, warnings


def _ensure_arduino_include(code: str) -> str:
    """Prepend #include <Arduino.h> if not already present."""
    if "#include <Arduino.h>" in code or '#include "Arduino.h"' in code:
        return code
    return '#include <Arduino.h>\n\n' + code


async def compile_arduino(code: str, mcu_type: str = "atmega328p") -> CompileResponse:
    """Compile Arduino/C code to an ELF binary using avr-gcc.

    Creates a temp directory, writes the code, compiles, and links against
    the pre-built Arduino core library (libarduino.a).
    """
    if mcu_type not in MCU_FLAGS:
        return CompileResponse(
            status="error",
            errors=[f"Unsupported MCU type: {mcu_type}. Supported: {list(MCU_FLAGS.keys())}"],
        )

    flags = MCU_FLAGS[mcu_type]
    code = _ensure_arduino_include(code)

    tmp_dir = Path(tempfile.mkdtemp(prefix="fuse_avr_"))
    src_file = tmp_dir / "sketch.cpp"
    obj_file = tmp_dir / "sketch.o"
    elf_file = tmp_dir / "firmware.elf"

    src_file.write_text(code)

    # Step 1: Compile .cpp -> .o
    compile_cmd = [
        AVR_GCC_PATH,
        f"-mmcu={flags['mmcu']}",
        f"-DF_CPU={flags['f_cpu']}",
        "-Os",
        "-std=gnu++11",
        "-ffunction-sections",
        "-fdata-sections",
        "-fno-exceptions",
        f"-I{ARDUINO_CORE_PATH}",
        f"-I{ARDUINO_VARIANT_PATH}",
        "-c", str(src_file),
        "-o", str(obj_file),
    ]

    try:
        proc = await asyncio.create_subprocess_exec(
            *compile_cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, stderr = await asyncio.wait_for(
            proc.communicate(), timeout=COMPILE_TIMEOUT
        )
    except asyncio.TimeoutError:
        return CompileResponse(
            status="error",
            errors=["Compilation timed out after 30 seconds"],
        )
    except FileNotFoundError:
        return CompileResponse(
            status="error",
            errors=[f"avr-gcc not found at '{AVR_GCC_PATH}'. Install avr-gcc or set AVR_GCC_PATH."],
        )

    stderr_text = stderr.decode(errors="replace")
    errors, warnings = _parse_gcc_output(stderr_text)

    if proc.returncode != 0:
        return CompileResponse(
            status="error",
            errors=errors or [stderr_text],
            warnings=warnings or None,
        )

    # Step 2: Link .o -> .elf
    link_cmd = [
        AVR_GCC_PATH,
        f"-mmcu={flags['mmcu']}",
        "-Wl,--gc-sections",
        "-o", str(elf_file),
        str(obj_file),
        f"-L{ARDUINO_LIB_PATH}",
        "-larduino",
    ]

    try:
        proc = await asyncio.create_subprocess_exec(
            *link_cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, stderr = await asyncio.wait_for(
            proc.communicate(), timeout=COMPILE_TIMEOUT
        )
    except asyncio.TimeoutError:
        return CompileResponse(
            status="error",
            errors=["Linking timed out after 30 seconds"],
            warnings=warnings or None,
        )

    link_stderr = stderr.decode(errors="replace")
    link_errors, link_warnings = _parse_gcc_output(link_stderr)
    warnings.extend(link_warnings)

    if proc.returncode != 0:
        return CompileResponse(
            status="error",
            errors=link_errors or [link_stderr],
            warnings=warnings or None,
        )

    return CompileResponse(
        status="success",
        elf_path=str(elf_file),
        warnings=warnings or None,
    )
