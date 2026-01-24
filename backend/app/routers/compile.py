from fastapi import APIRouter, HTTPException

from app.models.schemas import CompileRequest, CompileResponse
from app.services.compiler import compile_arduino

router = APIRouter(tags=["compile"])


@router.post("/compile", response_model=CompileResponse)
async def compile_firmware(request: CompileRequest) -> CompileResponse:
    """Compile Arduino/C code to ELF binary.

    The ELF file is stored temporarily and its path is returned.
    The path can be passed to the co-simulation endpoint.
    """
    try:
        return await compile_arduino(code=request.code, mcu_type=request.mcu_type)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
