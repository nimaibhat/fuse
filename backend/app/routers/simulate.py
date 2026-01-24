from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.models.schemas import (
    SimulateRequest,
    SimulateResponse,
    MeasureRequest,
    MeasureResponse,
)
from app.services.simulation import (
    simulate_schematic,
    run_simulation,
    parse_raw_file,
    SimulationError,
    NgspiceNotFoundError,
    TimeoutError,
)
from app.services.measurements import measure_signal

router = APIRouter(tags=["simulate"])


class NetlistSimulateRequest(BaseModel):
    netlist: str
    timeout: int = 30


@router.post("/simulate", response_model=SimulateResponse)
async def simulate(req: SimulateRequest):
    return await simulate_schematic(req.schematic, req.analysis, req.params)


@router.post("/simulate/netlist", response_model=SimulateResponse)
async def simulate_from_netlist(req: NetlistSimulateRequest):
    try:
        raw_path, error = await run_simulation(req.netlist, timeout=req.timeout)
    except NgspiceNotFoundError as e:
        return SimulateResponse(status="error", netlist=req.netlist, error=str(e))
    except TimeoutError as e:
        return SimulateResponse(status="error", netlist=req.netlist, error=str(e))

    if error:
        return SimulateResponse(status="error", netlist=req.netlist, error=error)

    try:
        results = parse_raw_file(raw_path)
    except SimulationError as e:
        return SimulateResponse(status="error", netlist=req.netlist, error=str(e))
    except Exception as e:
        return SimulateResponse(
            status="error", netlist=req.netlist, error=f"Failed to parse results: {e}"
        )

    # Auto-measure first signal
    measurements: dict[str, float] = {}
    if results.signals:
        first_signal = next(iter(results.signals))
        try:
            measurements = measure_signal(results, first_signal, ["max", "min", "dc_value"])
        except Exception:
            pass

    return SimulateResponse(
        status="completed",
        netlist=req.netlist,
        results=results,
        measurements=measurements,
    )


@router.post("/measure", response_model=MeasureResponse)
async def measure(req: MeasureRequest):
    try:
        result = measure_signal(req.results, req.signal, req.measurements)
        return MeasureResponse(measurements=result)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
