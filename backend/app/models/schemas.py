from enum import Enum
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel


# --- Schematic Models ---


class Position(BaseModel):
    x: float
    y: float


class Component(BaseModel):
    id: str
    type: str
    position: Position
    rotation: int = 0
    properties: dict = {}
    label: Optional[str] = None


class Wire(BaseModel):
    id: str
    points: List[Position]
    fromComponent: Optional[str] = None
    fromPin: Optional[str] = None
    toComponent: Optional[str] = None
    toPin: Optional[str] = None


class SchematicData(BaseModel):
    components: List[Component]
    wires: List[Wire]
    metadata: dict = {}


# --- Simulation Models ---


class SimulateRequest(BaseModel):
    schematic: SchematicData
    analysis: Literal["transient", "dc", "ac"] = "transient"
    params: dict = {}  # e.g., {"stop_time": "10ms", "step": "1us"}


class SimulationResults(BaseModel):
    time: List[float]
    signals: Dict[str, List[float]]


class SimulateResponse(BaseModel):
    status: Literal["completed", "error"]
    netlist: Optional[str] = None
    results: Optional[SimulationResults] = None
    measurements: Optional[Dict[str, float]] = None
    error: Optional[str] = None


# --- Chat Models ---


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str
    schematic: SchematicData
    history: List[ChatMessage] = []
    project_id: Optional[str] = None


class ToolCall(BaseModel):
    name: str
    arguments: dict
    result: Optional[Any] = None


class SchematicUpdate(BaseModel):
    action: Literal[
        "add_component",
        "update_component",
        "remove_component",
        "add_wire",
        "remove_wire",
        "clear",
        "batch_update_positions",
    ]
    data: dict


class ChatResponseChunk(BaseModel):
    type: Literal[
        "content",
        "tool_call",
        "schematic_update",
        "simulation_result",
        "done",
        "error",
    ]
    content: Optional[str] = None
    tool_call: Optional[ToolCall] = None
    schematic_update: Optional[SchematicUpdate] = None
    simulation_result: Optional[SimulateResponse] = None
    error: Optional[str] = None


# --- Netlist Models ---


class NetlistRequest(BaseModel):
    schematic: SchematicData
    analysis: Literal["transient", "dc", "ac"] = "transient"
    params: dict = {}


class NetlistResponse(BaseModel):
    netlist: str
    warnings: List[str] = []
    errors: List[str] = []


# --- Measurement Models ---


class MeasureRequest(BaseModel):
    results: SimulationResults
    measurements: List[
        Literal[
            "dc_value",
            "ripple",
            "rise_time",
            "fall_time",
            "overshoot",
            "frequency",
            "min",
            "max",
        ]
    ]
    signal: str


class MeasureResponse(BaseModel):
    measurements: Dict[str, float]


# --- Firmware Co-Simulation Models ---


class CompileRequest(BaseModel):
    code: str
    mcu_type: str = "atmega328p"


class CompileResponse(BaseModel):
    status: Literal["success", "error"]
    elf_path: Optional[str] = None
    errors: Optional[List[str]] = None
    warnings: Optional[List[str]] = None


class FirmwareSimRequest(BaseModel):
    schematic: SchematicData
    code: str
    mcu_type: str = "atmega328p"
    duration_ms: int = 1000
    timestep_us: int = 1


class PinState(BaseModel):
    pin: int
    mode: Literal["input", "output", "input_pullup", "pwm"]
    value: float
    timestamp_us: int


class CoSimResults(BaseModel):
    time: List[float]
    pin_states: Dict[str, List[float]]
    analog_signals: Dict[str, List[float]]
    measurements: Dict[str, float]


class FirmwareSimResponse(BaseModel):
    status: Literal["completed", "error"]
    compile_output: CompileResponse
    results: Optional[CoSimResults] = None
    netlist: Optional[str] = None
    error: Optional[str] = None


# --- Breadboard Layout Models ---


class BreadboardHole(BaseModel):
    row: str
    col: int


class WireColor(str, Enum):
    RED = "red"
    BLACK = "black"
    BLUE = "blue"
    GREEN = "green"
    YELLOW = "yellow"
    ORANGE = "orange"
    WHITE = "white"


class BreadboardWire(BaseModel):
    id: str
    start: BreadboardHole
    end: BreadboardHole
    color: WireColor = WireColor.BLUE
    label: Optional[str] = None


class BreadboardComponentType(str, Enum):
    RESISTOR = "resistor"
    CAPACITOR = "capacitor"
    LED = "led"
    DIODE = "diode"
    IC = "ic"
    MCU = "mcu"
    TRANSISTOR = "transistor"
    BUTTON = "button"


class BreadboardComponent(BaseModel):
    id: str
    type: BreadboardComponentType
    label: str
    value: Optional[str] = None
    pins: List[BreadboardHole]
    pin_labels: Optional[List[str]] = None
    rotation: int = 0
    color: Optional[str] = None


class BreadboardLayout(BaseModel):
    components: List[BreadboardComponent]
    wires: List[BreadboardWire]
    vcc_voltage: float = 5.0
    notes: Optional[str] = None
