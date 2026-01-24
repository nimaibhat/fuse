from typing import Any, List
import uuid

from app.models.schemas import SchematicUpdate


AGENT_TOOLS = [
    {
        "name": "add_component",
        "description": "Add a component to the circuit schematic",
        "input_schema": {
            "type": "object",
            "properties": {
                "component_type": {
                    "type": "string",
                    "description": "Type from component library (e.g., 'resistor', 'capacitor', 'voltage_source', 'ground', 'diode', 'npn', 'atmega328p')",
                },
                "position": {
                    "type": "object",
                    "properties": {"x": {"type": "number"}, "y": {"type": "number"}},
                    "required": ["x", "y"],
                },
                "properties": {
                    "type": "object",
                    "description": "Component properties like value, model, type (e.g., {'value': '10k'}, {'value': '5', 'type': 'PULSE', 'v1': '0', 'v2': '5'})",
                },
                "label": {
                    "type": "string",
                    "description": "Optional label like 'R1', 'C_input', 'V_supply'",
                },
                "rotation": {
                    "type": "integer",
                    "description": "Rotation in degrees (0, 90, 180, 270)",
                    "enum": [0, 90, 180, 270],
                },
            },
            "required": ["component_type", "position"],
        },
    },
    {
        "name": "update_component",
        "description": "Update properties of an existing component",
        "input_schema": {
            "type": "object",
            "properties": {
                "component_id": {
                    "type": "string",
                    "description": "The ID or label of the component to update",
                },
                "properties": {
                    "type": "object",
                    "description": "Properties to update (e.g., {'value': '4.7k'})",
                },
                "label": {"type": "string", "description": "New label for the component"},
                "position": {
                    "type": "object",
                    "properties": {"x": {"type": "number"}, "y": {"type": "number"}},
                },
                "rotation": {"type": "integer", "enum": [0, 90, 180, 270]},
            },
            "required": ["component_id", "properties"],
        },
    },
    {
        "name": "remove_component",
        "description": "Remove a component and its connected wires from the schematic",
        "input_schema": {
            "type": "object",
            "properties": {
                "component_id": {
                    "type": "string",
                    "description": "The ID or label of the component to remove",
                },
            },
            "required": ["component_id"],
        },
    },
    {
        "name": "connect",
        "description": "Connect two component pins with a wire",
        "input_schema": {
            "type": "object",
            "properties": {
                "from_component": {
                    "type": "string",
                    "description": "ID or label of the source component",
                },
                "from_pin": {
                    "type": "string",
                    "description": "Pin ID on source (e.g., '1', '2', '+', '-', 'collector', 'base', 'emitter')",
                },
                "to_component": {
                    "type": "string",
                    "description": "ID or label of the destination component",
                },
                "to_pin": {
                    "type": "string",
                    "description": "Pin ID on destination",
                },
            },
            "required": ["from_component", "from_pin", "to_component", "to_pin"],
        },
    },
    {
        "name": "remove_wire",
        "description": "Remove a wire connection between components",
        "input_schema": {
            "type": "object",
            "properties": {
                "wire_id": {
                    "type": "string",
                    "description": "The ID of the wire to remove",
                },
            },
            "required": ["wire_id"],
        },
    },
    {
        "name": "run_simulation",
        "description": "Run SPICE simulation on the current circuit. Returns voltage/current waveforms.",
        "input_schema": {
            "type": "object",
            "properties": {
                "analysis": {
                    "type": "string",
                    "enum": ["transient", "dc", "ac"],
                    "description": "Type of analysis to run",
                },
                "params": {
                    "type": "object",
                    "description": "Analysis parameters. Transient: {stop_time, step}. DC: {source, start, stop, step}. AC: {variation, points, fstart, fstop}.",
                },
            },
            "required": ["analysis"],
        },
    },
    {
        "name": "measure",
        "description": "Take measurements from the most recent simulation results",
        "input_schema": {
            "type": "object",
            "properties": {
                "signal": {
                    "type": "string",
                    "description": "Signal name to measure (e.g., 'V(net1)', 'I(R1)')",
                },
                "measurements": {
                    "type": "array",
                    "items": {
                        "type": "string",
                        "enum": [
                            "dc_value",
                            "ripple",
                            "rise_time",
                            "fall_time",
                            "overshoot",
                            "frequency",
                            "min",
                            "max",
                        ],
                    },
                    "description": "List of measurements to perform",
                },
            },
            "required": ["signal", "measurements"],
        },
    },
    {
        "name": "clear_schematic",
        "description": "Remove all components and wires from the schematic",
        "input_schema": {
            "type": "object",
            "properties": {},
        },
    },
    {
        "name": "generate_firmware",
        "description": "Generate Arduino firmware code for the ATmega328P MCU in the schematic. Returns C/Arduino code that the user can review and edit.",
        "input_schema": {
            "type": "object",
            "properties": {
                "description": {
                    "type": "string",
                    "description": "What the firmware should do, e.g., 'blink LED on pin 13 every 500ms'",
                },
                "pins_used": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Which Arduino pins the firmware will use, e.g., ['D13', 'D2', 'A0']",
                },
            },
            "required": ["description"],
        },
    },
    {
        "name": "run_firmware_simulation",
        "description": "Compile Arduino code and run co-simulation with the circuit. Simulates both the MCU firmware and the analog circuit together, showing how GPIO outputs affect the circuit.",
        "input_schema": {
            "type": "object",
            "properties": {
                "code": {
                    "type": "string",
                    "description": "Arduino/C code to compile and simulate",
                },
                "duration_ms": {
                    "type": "integer",
                    "description": "How long to simulate in milliseconds (default 1000)",
                },
            },
            "required": ["code"],
        },
    },
    {
        "name": "auto_layout",
        "description": "Automatically arrange all components in the schematic for optimal readability. "
        "Places sources on the left, grounds at the bottom, and arranges components "
        "following signal flow left-to-right with proper spacing. "
        "Call this after adding all components and wires.",
        "input_schema": {
            "type": "object",
            "properties": {},
        },
    },
]


def tool_call_to_schematic_updates(
    tool_name: str, tool_args: dict, result: Any = None
) -> List[SchematicUpdate]:
    """Convert a tool call into SchematicUpdate(s) for the frontend."""

    if tool_name == "add_component":
        component_id = str(uuid.uuid4())
        return [SchematicUpdate(
            action="add_component",
            data={
                "id": component_id,
                "type": tool_args["component_type"],
                "position": tool_args["position"],
                "rotation": tool_args.get("rotation", 0),
                "properties": tool_args.get("properties", {}),
                "label": tool_args.get("label"),
            },
        )]

    elif tool_name == "update_component":
        return [SchematicUpdate(
            action="update_component",
            data={
                "id": tool_args["component_id"],
                "properties": tool_args.get("properties", {}),
                "label": tool_args.get("label"),
                "position": tool_args.get("position"),
                "rotation": tool_args.get("rotation"),
            },
        )]

    elif tool_name == "remove_component":
        return [SchematicUpdate(
            action="remove_component",
            data={"id": tool_args["component_id"]},
        )]

    elif tool_name == "connect":
        wire_id = str(uuid.uuid4())
        return [SchematicUpdate(
            action="add_wire",
            data={
                "id": wire_id,
                "fromComponent": tool_args["from_component"],
                "fromPin": tool_args["from_pin"],
                "toComponent": tool_args["to_component"],
                "toPin": tool_args["to_pin"],
            },
        )]

    elif tool_name == "remove_wire":
        return [SchematicUpdate(
            action="remove_wire",
            data={"id": tool_args["wire_id"]},
        )]

    elif tool_name == "clear_schematic":
        return [SchematicUpdate(
            action="clear",
            data={},
        )]

    # run_simulation, measure, and auto_layout don't produce updates here
    # (auto_layout is handled in _execute_tool with the layout result)
    return []
