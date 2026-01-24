from fastapi import APIRouter

from ..models.schemas import SchematicData, BreadboardLayout
from ..services.breadboard_generator import generate_breadboard_layout

router = APIRouter(prefix="/api/v1", tags=["breadboard"])


@router.post("/breadboard/generate", response_model=BreadboardLayout)
async def generate_breadboard(schematic: SchematicData) -> BreadboardLayout:
    return generate_breadboard_layout(schematic)
