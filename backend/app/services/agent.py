import json
import uuid
from typing import Any, AsyncIterator, List, Optional, Tuple

import anthropic

from app.config import ANTHROPIC_API_KEY
from app.models.schemas import (
    ChatMessage,
    ChatResponseChunk,
    SchematicData,
    SchematicUpdate,
    SimulateResponse,
    SimulationResults,
    ToolCall,
    Component,
    Wire,
    Position,
)
from app.services.agent_tools import AGENT_TOOLS, tool_call_to_schematic_updates
from app.services.layout import auto_layout
from app.services.simulation import simulate_schematic
from app.services.compiler import compile_arduino
from app.services.cosim_bridge import run_cosimulation
from app.services.measurements import measure_signal
from app.data.components import COMPONENT_LIBRARY


class CircuitAgent:
    def __init__(self):
        self.client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY)
        self.model = "claude-sonnet-4-20250514"

    def get_system_prompt(self, schematic: SchematicData) -> str:
        """Generate system prompt with current schematic state."""
        return f"""You are Fuse, an AI assistant that helps users design and debug electronic circuits.

You have access to a schematic canvas where you can add, modify, and connect components. You can run SPICE simulations and analyze results.

## Available Components
{self._format_component_library()}

## Current Schematic State
{self._format_schematic(schematic)}

## Your Workflow
When designing a circuit:
1. Understand what the user wants to build
2. Break down into subcircuits if complex
3. Add components one by one, explaining your choices
4. Connect components appropriately
5. Run simulation to verify
6. Analyze results - check if specs are met
7. If there are issues, diagnose and fix
8. Iterate until the design works

## Microcontroller (ATmega328P / Arduino Uno)
You can add an ATmega328P microcontroller (component type: 'atmega328p') to the schematic.

Pin mapping:
- Digital: D0-D13 (D3, D5, D6, D9, D10, D11 support PWM via analogWrite)
- Analog inputs: A0-A5
- Power: VCC (5V), GND, AREF

When the schematic contains an MCU:
- Use `generate_firmware` to write Arduino code for the desired behavior
- Use `run_firmware_simulation` to co-simulate firmware + circuit together
- Connect MCU output pins through appropriate resistors to LEDs, transistors, etc.
- Connect sensors/buttons to MCU input pins with proper pull-up/pull-down resistors
- Always connect VCC and GND on the MCU
- The co-simulation will show both digital pin states and analog circuit voltages

Arduino functions available: pinMode, digitalWrite, digitalRead, analogRead, analogWrite, delay, delayMicroseconds, millis, micros

## Guidelines
- Always explain your reasoning in simple terms
- Use realistic component values
- Consider practical constraints (availability, cost, tolerances)
- Warn about potential issues (thermal, EMI, stability, etc.)
- When simulation shows problems, explain what's wrong and why your fix will help
- After adding all components and connecting them with wires, call auto_layout to arrange the schematic cleanly
- Always include a ground component and connect it appropriately
- Label components clearly (R1, R2, C1, V_in, etc.)
- For MCU circuits, generate and test firmware as part of the design process
"""

    def _format_component_library(self) -> str:
        """Format component library for the system prompt."""
        lines = []
        categories: dict[str, list] = {}
        for comp in COMPONENT_LIBRARY:
            categories.setdefault(comp["category"], []).append(comp)

        for category, components in categories.items():
            lines.append(f"\n### {category.title()}")
            for comp in components:
                pins = ", ".join(p["id"] for p in comp["pins"])
                defaults = ", ".join(f"{k}={v}" for k, v in comp["default_properties"].items())
                lines.append(f"- **{comp['type']}** ({comp['name']}): pins=[{pins}], defaults=[{defaults}]")

        return "\n".join(lines)

    def _format_schematic(self, schematic: SchematicData) -> str:
        """Format current schematic state for the system prompt."""
        if not schematic.components:
            return "Empty schematic - no components or wires."

        lines = [f"Components ({len(schematic.components)}):"]
        for comp in schematic.components:
            label = comp.label or comp.id
            props = ", ".join(f"{k}={v}" for k, v in (comp.properties or {}).items())
            lines.append(f"  - {label} ({comp.type}) at ({comp.position.x}, {comp.position.y}) [{props}]")

        if schematic.wires:
            lines.append(f"\nWires ({len(schematic.wires)}):")
            for wire in schematic.wires:
                lines.append(f"  - {wire.fromComponent}.{wire.fromPin} -> {wire.toComponent}.{wire.toPin}")

        return "\n".join(lines)

    def _build_messages(self, history: List[ChatMessage], message: str) -> list:
        """Build the messages array for the API call."""
        messages = []
        for msg in history:
            messages.append({"role": msg.role, "content": msg.content})
        messages.append({"role": "user", "content": message})
        return messages

    async def chat(
        self,
        message: str,
        schematic: SchematicData,
        history: List[ChatMessage],
    ) -> AsyncIterator[ChatResponseChunk]:
        """
        Stream a response, executing tools as needed.
        Yields ChatResponseChunk objects.
        """
        messages = self._build_messages(history, message)
        current_schematic = schematic.model_copy(deep=True)
        simulation_results: Optional[SimulationResults] = None

        # Agentic loop: keep calling Claude until no more tool use
        while True:
            tool_uses = []
            full_text = ""

            try:
                with self.client.messages.stream(
                    model=self.model,
                    max_tokens=4096,
                    system=self.get_system_prompt(current_schematic),
                    messages=messages,
                    tools=AGENT_TOOLS,
                ) as stream:
                    current_tool_name: Optional[str] = None
                    current_tool_id: Optional[str] = None
                    current_tool_json = ""

                    for event in stream:
                        if event.type == "content_block_start":
                            if event.content_block.type == "tool_use":
                                current_tool_name = event.content_block.name
                                current_tool_id = event.content_block.id
                                current_tool_json = ""

                        elif event.type == "content_block_delta":
                            if event.delta.type == "text_delta":
                                full_text += event.delta.text
                                yield ChatResponseChunk(
                                    type="content", content=event.delta.text
                                )
                            elif event.delta.type == "input_json_delta":
                                current_tool_json += event.delta.partial_json

                        elif event.type == "content_block_stop":
                            if current_tool_name and current_tool_id:
                                try:
                                    args = json.loads(current_tool_json) if current_tool_json else {}
                                except json.JSONDecodeError:
                                    args = {}
                                tool_uses.append({
                                    "id": current_tool_id,
                                    "name": current_tool_name,
                                    "input": args,
                                })
                                current_tool_name = None
                                current_tool_id = None
                                current_tool_json = ""

            except anthropic.APIError as e:
                yield ChatResponseChunk(type="error", error=f"API error: {str(e)}")
                return

            # If no tool calls, we're done
            if not tool_uses:
                yield ChatResponseChunk(type="done")
                return

            # Build assistant message content for the conversation
            assistant_content: list = []
            if full_text:
                assistant_content.append({"type": "text", "text": full_text})
            for tool_use in tool_uses:
                assistant_content.append({
                    "type": "tool_use",
                    "id": tool_use["id"],
                    "name": tool_use["name"],
                    "input": tool_use["input"],
                })

            messages.append({"role": "assistant", "content": assistant_content})

            # Execute each tool and collect results
            tool_result_blocks: list = []

            for tool_use in tool_uses:
                result, schematic_updates, sim_response = await self._execute_tool(
                    tool_use["name"],
                    tool_use["input"],
                    current_schematic,
                    simulation_results,
                )

                tool_result_blocks.append({
                    "type": "tool_result",
                    "tool_use_id": tool_use["id"],
                    "content": json.dumps(result, default=str),
                })

                # Yield tool call to frontend
                yield ChatResponseChunk(
                    type="tool_call",
                    tool_call=ToolCall(
                        name=tool_use["name"],
                        arguments=tool_use["input"],
                        result=result,
                    ),
                )

                # Yield schematic updates if applicable
                for update in schematic_updates:
                    yield ChatResponseChunk(
                        type="schematic_update",
                        schematic_update=update,
                    )

                # Yield simulation result if applicable
                if sim_response:
                    simulation_results = sim_response.results
                    yield ChatResponseChunk(
                        type="simulation_result",
                        simulation_result=sim_response,
                    )

            messages.append({"role": "user", "content": tool_result_blocks})

    async def _execute_tool(
        self,
        tool_name: str,
        tool_args: dict,
        schematic: SchematicData,
        sim_results: Optional[SimulationResults],
    ) -> Tuple[Any, List[SchematicUpdate], Optional[SimulateResponse]]:
        """Execute a tool and return (result, schematic_updates, sim_response)."""

        schematic_updates = tool_call_to_schematic_updates(tool_name, tool_args)
        sim_response: Optional[SimulateResponse] = None

        if tool_name == "add_component":
            comp_id = schematic_updates[0].data["id"] if schematic_updates else str(uuid.uuid4())
            new_component = Component(
                id=comp_id,
                type=tool_args["component_type"],
                position=Position(**tool_args["position"]),
                rotation=tool_args.get("rotation", 0),
                properties=tool_args.get("properties", {}),
                label=tool_args.get("label"),
            )
            schematic.components.append(new_component)
            result = {"success": True, "component_id": comp_id, "label": new_component.label}

        elif tool_name == "update_component":
            comp_id = tool_args["component_id"]
            comp = self._find_component(schematic, comp_id)
            if comp:
                for key, val in tool_args.get("properties", {}).items():
                    comp.properties[key] = val
                if "label" in tool_args:
                    comp.label = tool_args["label"]
                if "position" in tool_args:
                    comp.position = Position(**tool_args["position"])
                if "rotation" in tool_args:
                    comp.rotation = tool_args["rotation"]
                result = {"success": True, "component_id": comp_id}
            else:
                result = {"success": False, "error": f"Component '{comp_id}' not found"}
                schematic_updates = []

        elif tool_name == "remove_component":
            comp_id = tool_args["component_id"]
            comp = self._find_component(schematic, comp_id)
            if comp:
                schematic.components = [c for c in schematic.components if c.id != comp.id]
                # Remove connected wires
                label = comp.label or comp.id
                schematic.wires = [
                    w for w in schematic.wires
                    if w.fromComponent != label and w.toComponent != label
                    and w.fromComponent != comp.id and w.toComponent != comp.id
                ]
                result = {"success": True, "removed": comp_id}
            else:
                result = {"success": False, "error": f"Component '{comp_id}' not found"}
                schematic_updates = []

        elif tool_name == "connect":
            wire_id = schematic_updates[0].data["id"] if schematic_updates else str(uuid.uuid4())
            new_wire = Wire(
                id=wire_id,
                points=[],
                fromComponent=tool_args["from_component"],
                fromPin=tool_args["from_pin"],
                toComponent=tool_args["to_component"],
                toPin=tool_args["to_pin"],
            )
            schematic.wires.append(new_wire)
            result = {"success": True, "wire_id": wire_id}

        elif tool_name == "remove_wire":
            wire_id = tool_args["wire_id"]
            found = any(w.id == wire_id for w in schematic.wires)
            if found:
                schematic.wires = [w for w in schematic.wires if w.id != wire_id]
                result = {"success": True, "removed": wire_id}
            else:
                result = {"success": False, "error": f"Wire '{wire_id}' not found"}
                schematic_updates = []

        elif tool_name == "run_simulation":
            analysis = tool_args.get("analysis", "transient")
            params = tool_args.get("params", {})
            sim_response = await simulate_schematic(schematic, analysis, params)
            if sim_response.status == "completed":
                result = {
                    "success": True,
                    "signals": list(sim_response.results.signals.keys()) if sim_response.results else [],
                    "measurements": sim_response.measurements,
                    "num_points": len(sim_response.results.time) if sim_response.results else 0,
                }
            else:
                result = {"success": False, "error": sim_response.error}

        elif tool_name == "measure":
            if not sim_results:
                result = {"success": False, "error": "No simulation results available. Run a simulation first."}
            else:
                signal_name = tool_args["signal"]
                measurements = tool_args.get("measurements", [])
                try:
                    measured = measure_signal(sim_results, signal_name, measurements)
                    result = {"success": True, "measurements": measured}
                except ValueError as e:
                    result = {"success": False, "error": str(e)}

        elif tool_name == "generate_firmware":
            description = tool_args["description"]
            pins_used = tool_args.get("pins_used", [])
            code = self._generate_arduino_code(description, pins_used, schematic)
            result = {"success": True, "code": code}

        elif tool_name == "run_firmware_simulation":
            code = tool_args["code"]
            duration_ms = tool_args.get("duration_ms", 1000)

            # First compile
            compile_result = await compile_arduino(code, "atmega328p")
            if compile_result.status == "error":
                result = {
                    "success": False,
                    "error": "Compilation failed",
                    "compile_errors": compile_result.errors,
                }
            else:
                # Run co-simulation
                try:
                    cosim_results = await run_cosimulation(
                        elf_path=compile_result.elf_path,
                        schematic=schematic,
                        duration_ms=duration_ms,
                    )
                    # Build a SimulateResponse so it shows in waveforms
                    sim_response = SimulateResponse(
                        status="completed",
                        results=SimulationResults(
                            time=cosim_results.time,
                            signals={**cosim_results.pin_states, **cosim_results.analog_signals},
                        ),
                        measurements=cosim_results.measurements,
                    )
                    result = {
                        "success": True,
                        "signals": list(sim_response.results.signals.keys()),
                        "measurements": cosim_results.measurements,
                        "duration_ms": duration_ms,
                        "num_points": len(cosim_results.time),
                    }
                except Exception as e:
                    result = {"success": False, "error": str(e)}
                    sim_response = None

        elif tool_name == "clear_schematic":
            schematic.components = []
            schematic.wires = []
            result = {"success": True, "message": "Schematic cleared"}

        elif tool_name == "auto_layout":
            new_schematic = auto_layout(schematic)
            # Build batch update with all new positions/rotations
            updates_list = []
            for new_comp in new_schematic.components:
                updates_list.append({
                    "id": new_comp.id,
                    "position": {"x": new_comp.position.x, "y": new_comp.position.y},
                    "rotation": new_comp.rotation,
                })
            schematic_updates = [SchematicUpdate(
                action="batch_update_positions",
                data={"updates": updates_list},
            )]
            # Apply to local schematic state
            schematic.components = new_schematic.components
            result = {"success": True, "components_repositioned": len(updates_list)}

        else:
            result = {"success": False, "error": f"Unknown tool: {tool_name}"}
            schematic_updates = []

        return result, schematic_updates, sim_response

    def _find_component(self, schematic: SchematicData, identifier: str) -> Optional[Component]:
        """Find a component by ID or label."""
        for comp in schematic.components:
            if comp.id == identifier or comp.label == identifier:
                return comp
        return None

    def _generate_arduino_code(
        self, description: str, pins_used: list, schematic: SchematicData
    ) -> str:
        """Generate Arduino code using Claude based on the description and circuit context.

        Uses a separate non-streaming call to generate the firmware code.
        """
        # Build context about what's connected to the MCU
        mcu_connections = []
        mcu = next(
            (c for c in schematic.components if c.type == "atmega328p"), None
        )
        if mcu:
            mcu_label = mcu.label or mcu.id
            for wire in schematic.wires:
                if wire.fromComponent == mcu_label:
                    mcu_connections.append(
                        f"Pin {wire.fromPin} -> {wire.toComponent}.{wire.toPin}"
                    )
                elif wire.toComponent == mcu_label:
                    mcu_connections.append(
                        f"Pin {wire.toPin} <- {wire.fromComponent}.{wire.fromPin}"
                    )

        connections_str = "\n".join(mcu_connections) if mcu_connections else "No connections yet"
        pins_str = ", ".join(pins_used) if pins_used else "not specified"

        response = self.client.messages.create(
            model=self.model,
            max_tokens=2048,
            messages=[{
                "role": "user",
                "content": f"""Generate Arduino code for an ATmega328P (Arduino Uno).

Description: {description}
Pins to use: {pins_str}

MCU connections in the circuit:
{connections_str}

Requirements:
- Write complete Arduino code with setup() and loop()
- Use only: pinMode, digitalWrite, digitalRead, analogRead, analogWrite, delay, delayMicroseconds, millis, micros
- Use standard Arduino pin numbers (0-13 for digital, A0-A5 for analog)
- Add brief comments explaining the logic
- Do NOT include any explanation outside the code

Return ONLY the code, no markdown fences or explanations.""",
            }],
        )

        return response.content[0].text.strip()
