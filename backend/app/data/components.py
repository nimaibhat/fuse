from typing import Dict, Optional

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
    "atmega328p": "X",  # Subcircuit placeholder, handled by co-sim engine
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
    # --- Microcontrollers ---
    {
        "type": "atmega328p",
        "name": "ATmega328P (Arduino Uno)",
        "category": "microcontrollers",
        "pins": [
            # Digital pins
            {"id": "D0", "name": "D0", "position": {"x": 0, "y": 20}},
            {"id": "D1", "name": "D1", "position": {"x": 0, "y": 40}},
            {"id": "D2", "name": "D2", "position": {"x": 0, "y": 60}},
            {"id": "D3", "name": "D3", "position": {"x": 0, "y": 80}},       # PWM
            {"id": "D4", "name": "D4", "position": {"x": 0, "y": 100}},
            {"id": "D5", "name": "D5", "position": {"x": 0, "y": 120}},      # PWM
            {"id": "D6", "name": "D6", "position": {"x": 0, "y": 140}},      # PWM
            {"id": "D7", "name": "D7", "position": {"x": 0, "y": 160}},
            {"id": "D8", "name": "D8", "position": {"x": 120, "y": 160}},
            {"id": "D9", "name": "D9", "position": {"x": 120, "y": 140}},    # PWM
            {"id": "D10", "name": "D10", "position": {"x": 120, "y": 120}},  # PWM
            {"id": "D11", "name": "D11", "position": {"x": 120, "y": 100}},  # PWM
            {"id": "D12", "name": "D12", "position": {"x": 120, "y": 80}},
            {"id": "D13", "name": "D13", "position": {"x": 120, "y": 60}},
            # Analog pins
            {"id": "A0", "name": "A0", "position": {"x": 120, "y": 20}},
            {"id": "A1", "name": "A1", "position": {"x": 120, "y": 40}},
            {"id": "A2", "name": "A2", "position": {"x": 40, "y": 0}},
            {"id": "A3", "name": "A3", "position": {"x": 60, "y": 0}},
            {"id": "A4", "name": "A4", "position": {"x": 80, "y": 0}},
            {"id": "A5", "name": "A5", "position": {"x": 100, "y": 0}},
            # Power
            {"id": "VCC", "name": "VCC", "position": {"x": 40, "y": 180}},
            {"id": "GND", "name": "GND", "position": {"x": 80, "y": 180}},
            {"id": "AREF", "name": "AREF", "position": {"x": 60, "y": 180}},
        ],
        "default_properties": {
            "clock_speed": "16000000",
            "variant": "arduino_uno",
        },
        "spice_template": "",  # MCU handled by co-sim engine, not direct SPICE
        "description": "ATmega328P microcontroller as used in Arduino Uno. "
        "Digital pins 3,5,6,9,10,11 support PWM.",
    },
]


# --- MCU Pin Helpers ---

_ATMEGA328P_PWM_PINS = {"D3", "D5", "D6", "D9", "D10", "D11"}

_ATMEGA328P_PIN_MAP: Dict[str, int] = {
    # Digital pins -> AVR port/pin numbers (PD0-PD7, PB0-PB5)
    "D0": 2,   # PD0
    "D1": 3,   # PD1
    "D2": 4,   # PD2
    "D3": 5,   # PD3
    "D4": 6,   # PD4
    "D5": 11,  # PD5
    "D6": 12,  # PD6
    "D7": 13,  # PD7
    "D8": 14,  # PB0
    "D9": 15,  # PB1
    "D10": 16, # PB2
    "D11": 17, # PB3
    "D12": 18, # PB4
    "D13": 19, # PB5
    # Analog pins -> AVR pin numbers (PC0-PC5)
    "A0": 23,  # PC0
    "A1": 24,  # PC1
    "A2": 25,  # PC2
    "A3": 26,  # PC3
    "A4": 27,  # PC4
    "A5": 28,  # PC5
}

_ATMEGA328P_ADC_CHANNELS: Dict[str, int] = {
    "A0": 0,
    "A1": 1,
    "A2": 2,
    "A3": 3,
    "A4": 4,
    "A5": 5,
}


def get_mcu_pin_mapping(mcu_type: str) -> Dict[str, int]:
    """Maps Arduino pin names to ATmega328P physical pin numbers."""
    if mcu_type == "atmega328p":
        return dict(_ATMEGA328P_PIN_MAP)
    raise ValueError(f"Unknown MCU type: {mcu_type}")


def is_pwm_pin(mcu_type: str, pin: str) -> bool:
    """Returns True if the pin supports PWM."""
    if mcu_type == "atmega328p":
        return pin in _ATMEGA328P_PWM_PINS
    raise ValueError(f"Unknown MCU type: {mcu_type}")


def get_adc_channel(mcu_type: str, pin: str) -> Optional[int]:
    """Returns ADC channel number for analog pins, None for digital-only."""
    if mcu_type == "atmega328p":
        return _ATMEGA328P_ADC_CHANNELS.get(pin)
    raise ValueError(f"Unknown MCU type: {mcu_type}")
