from typing import List, Optional

from fastapi import APIRouter
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

from app.models.schemas import (
    ChatRequest,
    ChatResponseChunk,
    SchematicUpdate,
    ToolCall,
)
from app.services.agent import CircuitAgent

router = APIRouter(tags=["chat"])


class ChatSyncResponse(BaseModel):
    content: str
    tool_calls: List[ToolCall] = []
    schematic_updates: List[SchematicUpdate] = []
    error: Optional[str] = None


@router.post("/chat")
async def chat(request: ChatRequest):
    agent = CircuitAgent()

    async def event_generator():
        async for chunk in agent.chat(
            message=request.message,
            schematic=request.schematic,
            history=request.history,
        ):
            yield {
                "event": chunk.type,
                "data": chunk.model_dump_json(exclude_none=True),
            }

    return EventSourceResponse(event_generator())


@router.post("/chat/sync", response_model=ChatSyncResponse)
async def chat_sync(request: ChatRequest):
    agent = CircuitAgent()

    content = ""
    tool_calls: List[ToolCall] = []
    schematic_updates: List[SchematicUpdate] = []
    error: Optional[str] = None

    async for chunk in agent.chat(
        message=request.message,
        schematic=request.schematic,
        history=request.history,
    ):
        if chunk.type == "content" and chunk.content:
            content += chunk.content
        elif chunk.type == "tool_call" and chunk.tool_call:
            tool_calls.append(chunk.tool_call)
        elif chunk.type == "schematic_update" and chunk.schematic_update:
            schematic_updates.append(chunk.schematic_update)
        elif chunk.type == "error" and chunk.error:
            error = chunk.error

    return ChatSyncResponse(
        content=content,
        tool_calls=tool_calls,
        schematic_updates=schematic_updates,
        error=error,
    )
