import os
from dotenv import load_dotenv

load_dotenv()

ANTHROPIC_API_KEY = os.environ["ANTHROPIC_API_KEY"]
NGSPICE_PATH = os.getenv("NGSPICE_PATH", "/usr/bin/ngspice")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")
