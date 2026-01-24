COMPONENT_SPICE_MAP: dict[str, str] = {
    "resistor": "R",
    "capacitor": "C",
    "inductor": "L",
    "potentiometer": "R",
    "voltage_source": "V",
    "current_source": "I",
    "ac_source": "V",
    "battery": "V",
    "diode": "D",
    "led": "D",
    "zener": "D",
    "schottky": "D",
    "npn": "Q",
    "pnp": "Q",
    "mosfet_n": "M",
    "mosfet_p": "M",
    "opamp": "E",
    "switch": "R",
    "push_button": "R",
}

COMPONENT_LIBRARY = [
    {
        "type": "resistor",
        "name": "Resistor",
        "category": "passive",
        "pins": [
            {"id": "1", "name": "1", "position": {"x": 0, "y": -30}},
            {"id": "2", "name": "2", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"value": "1k"},
    },
    {
        "type": "capacitor",
        "name": "Capacitor",
        "category": "passive",
        "pins": [
            {"id": "1", "name": "1", "position": {"x": 0, "y": -30}},
            {"id": "2", "name": "2", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"value": "1u"},
    },
    {
        "type": "inductor",
        "name": "Inductor",
        "category": "passive",
        "pins": [
            {"id": "1", "name": "1", "position": {"x": 0, "y": -30}},
            {"id": "2", "name": "2", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"value": "1m"},
    },
    {
        "type": "potentiometer",
        "name": "Potentiometer",
        "category": "passive",
        "pins": [
            {"id": "1", "name": "1", "position": {"x": 0, "y": -30}},
            {"id": "2", "name": "2", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"value": "10k"},
    },
    {
        "type": "voltage_source",
        "name": "DC Source",
        "category": "sources",
        "pins": [
            {"id": "+", "name": "+", "position": {"x": 0, "y": -30}},
            {"id": "-", "name": "-", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"value": "5", "type": "DC"},
    },
    {
        "type": "ac_source",
        "name": "AC Source",
        "category": "sources",
        "pins": [
            {"id": "+", "name": "+", "position": {"x": 0, "y": -30}},
            {"id": "-", "name": "-", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"value": "5", "type": "SIN", "freq": "1k"},
    },
    {
        "type": "current_source",
        "name": "Current Source",
        "category": "sources",
        "pins": [
            {"id": "+", "name": "+", "position": {"x": 0, "y": -30}},
            {"id": "-", "name": "-", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"value": "1m", "type": "DC"},
    },
    {
        "type": "battery",
        "name": "Battery",
        "category": "sources",
        "pins": [
            {"id": "+", "name": "+", "position": {"x": 0, "y": -30}},
            {"id": "-", "name": "-", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"value": "9", "type": "DC"},
    },
    {
        "type": "diode",
        "name": "Diode",
        "category": "semiconductors",
        "pins": [
            {"id": "anode", "name": "Anode", "position": {"x": 0, "y": -30}},
            {"id": "cathode", "name": "Cathode", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"model": "D1N4148"},
    },
    {
        "type": "led",
        "name": "LED",
        "category": "semiconductors",
        "pins": [
            {"id": "anode", "name": "Anode", "position": {"x": 0, "y": -30}},
            {"id": "cathode", "name": "Cathode", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"model": "DLED"},
    },
    {
        "type": "zener",
        "name": "Zener Diode",
        "category": "semiconductors",
        "pins": [
            {"id": "anode", "name": "Anode", "position": {"x": 0, "y": -30}},
            {"id": "cathode", "name": "Cathode", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"model": "DZ5V1"},
    },
    {
        "type": "schottky",
        "name": "Schottky Diode",
        "category": "semiconductors",
        "pins": [
            {"id": "anode", "name": "Anode", "position": {"x": 0, "y": -30}},
            {"id": "cathode", "name": "Cathode", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"model": "DSCHOTTKY"},
    },
    {
        "type": "npn",
        "name": "NPN Transistor",
        "category": "semiconductors",
        "pins": [
            {"id": "collector", "name": "Collector", "position": {"x": 0, "y": -30}},
            {"id": "base", "name": "Base", "position": {"x": -30, "y": 0}},
            {"id": "emitter", "name": "Emitter", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"model": "Q2N2222"},
    },
    {
        "type": "pnp",
        "name": "PNP Transistor",
        "category": "semiconductors",
        "pins": [
            {"id": "collector", "name": "Collector", "position": {"x": 0, "y": -30}},
            {"id": "base", "name": "Base", "position": {"x": -30, "y": 0}},
            {"id": "emitter", "name": "Emitter", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"model": "Q2N2907"},
    },
    {
        "type": "mosfet_n",
        "name": "N-MOSFET",
        "category": "semiconductors",
        "pins": [
            {"id": "drain", "name": "Drain", "position": {"x": 0, "y": -30}},
            {"id": "gate", "name": "Gate", "position": {"x": -30, "y": 0}},
            {"id": "source", "name": "Source", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"model": "NMOS", "W": "10u", "L": "1u"},
    },
    {
        "type": "mosfet_p",
        "name": "P-MOSFET",
        "category": "semiconductors",
        "pins": [
            {"id": "drain", "name": "Drain", "position": {"x": 0, "y": -30}},
            {"id": "gate", "name": "Gate", "position": {"x": -30, "y": 0}},
            {"id": "source", "name": "Source", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"model": "PMOS", "W": "10u", "L": "1u"},
    },
    {
        "type": "opamp",
        "name": "Op-Amp",
        "category": "semiconductors",
        "pins": [
            {"id": "in+", "name": "In+", "position": {"x": -30, "y": -15}},
            {"id": "in-", "name": "In-", "position": {"x": -30, "y": 15}},
            {"id": "out", "name": "Out", "position": {"x": 30, "y": 0}},
        ],
        "default_properties": {"gain": "100000"},
    },
    {
        "type": "ground",
        "name": "Ground",
        "category": "connections",
        "pins": [
            {"id": "1", "name": "GND", "position": {"x": 0, "y": -10}},
        ],
        "default_properties": {},
    },
    {
        "type": "switch",
        "name": "Switch (closed)",
        "category": "connections",
        "pins": [
            {"id": "1", "name": "1", "position": {"x": 0, "y": -30}},
            {"id": "2", "name": "2", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"value": "0.001"},
    },
    {
        "type": "push_button",
        "name": "Switch (open)",
        "category": "connections",
        "pins": [
            {"id": "1", "name": "1", "position": {"x": 0, "y": -30}},
            {"id": "2", "name": "2", "position": {"x": 0, "y": 30}},
        ],
        "default_properties": {"value": "1G"},
    },
]
