from fastapi import APIRouter, HTTPException

from app.models.schemas import NetlistRequest, NetlistResponse
from app.services.netlist import generate_netlist
from app.data.components import COMPONENT_LIBRARY

router = APIRouter(tags=["netlist"])


@router.post("/netlist/generate", response_model=NetlistResponse)
async def netlist_generate(req: NetlistRequest):
    netlist, warnings, errors = generate_netlist(req.schematic, req.analysis, req.params)
    return NetlistResponse(netlist=netlist, warnings=warnings, errors=errors)


@router.get("/components")
async def list_components() -> dict[str, list[dict]]:
    categories: dict[str, list[dict]] = {}
    for comp in COMPONENT_LIBRARY:
        cat = comp["category"]
        categories.setdefault(cat, []).append(comp)
    return categories


@router.get("/components/{component_type}")
async def get_component(component_type: str) -> dict:
    for comp in COMPONENT_LIBRARY:
        if comp["type"] == component_type:
            return comp
    raise HTTPException(status_code=404, detail=f"Component type '{component_type}' not found")
