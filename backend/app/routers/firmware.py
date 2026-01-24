import asyncio
import json
from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.models.schemas import (
    FirmwareSimRequest,
    FirmwareSimResponse,
    CoSimResults,
)
from app.services.compiler import compile_arduino
from app.services.cosim_bridge import run_cosimulation

router = APIRouter(prefix="/firmware", tags=["firmware"])


@router.post("/simulate", response_model=FirmwareSimResponse)
async def simulate_firmware(request: FirmwareSimRequest):
    """Compile Arduino code and run co-simulation with the circuit."""

    # Step 1: Compile
    compile_result = await compile_arduino(request.code, request.mcu_type)

    if compile_result.status == "error" or not compile_result.elf_path:
        return FirmwareSimResponse(
            status="error",
            compile_output=compile_result,
            error="Compilation failed",
        )

    # Step 2: Run co-simulation
    try:
        results = await run_cosimulation(
            elf_path=compile_result.elf_path,
            schematic=request.schematic,
            duration_ms=request.duration_ms,
            timestep_us=request.timestep_us,
        )
    except Exception as e:
        return FirmwareSimResponse(
            status="error",
            compile_output=compile_result,
            error=str(e),
        )

    return FirmwareSimResponse(
        status="completed",
        compile_output=compile_result,
        results=results,
    )


@router.post("/simulate/stream")
async def simulate_firmware_stream(request: FirmwareSimRequest):
    """Stream firmware simulation progress via SSE."""

    async def event_stream():
        # Phase 1: Compile
        yield _sse({"event": "progress", "data": {"phase": "compiling", "progress": 0}})

        compile_result = await compile_arduino(request.code, request.mcu_type)

        if compile_result.status == "error" or not compile_result.elf_path:
            yield _sse({
                "event": "error",
                "data": {
                    "message": "Compilation failed",
                    "compile_output": compile_result.model_dump(),
                },
            })
            return

        yield _sse({
            "event": "progress",
            "data": {"phase": "compiled", "progress": 20, "compile_output": compile_result.model_dump()},
        })

        # Phase 2: Co-simulation
        yield _sse({"event": "progress", "data": {"phase": "simulating", "progress": 30}})

        try:
            results = await run_cosimulation(
                elf_path=compile_result.elf_path,
                schematic=request.schematic,
                duration_ms=request.duration_ms,
                timestep_us=request.timestep_us,
            )
        except Exception as e:
            yield _sse({"event": "error", "data": {"message": str(e)}})
            return

        yield _sse({
            "event": "complete",
            "data": {
                "results": results.model_dump(),
                "compile_output": compile_result.model_dump(),
            },
        })

    return StreamingResponse(event_stream(), media_type="text/event-stream")


def _sse(data: dict) -> str:
    return f"data: {json.dumps(data)}\n\n"
