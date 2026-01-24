import os
from dotenv import load_dotenv

load_dotenv()

ANTHROPIC_API_KEY = os.environ["ANTHROPIC_API_KEY"]
NGSPICE_PATH = os.getenv("NGSPICE_PATH", "/usr/bin/ngspice")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")

# AVR / Arduino toolchain
AVR_GCC_PATH = os.getenv("AVR_GCC_PATH", "avr-gcc")
ARDUINO_CORE_PATH = os.getenv("ARDUINO_CORE_PATH", "/opt/arduino/cores/arduino")
ARDUINO_VARIANT_PATH = os.getenv("ARDUINO_VARIANT_PATH", "/opt/arduino/variants/standard")
ARDUINO_LIB_PATH = os.getenv("ARDUINO_LIB_PATH", "/opt/arduino/lib")
SIMAVR_BRIDGE_PATH = os.getenv("SIMAVR_BRIDGE_PATH", "simavr_bridge")
