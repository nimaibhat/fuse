from typing import Any, List, Tuple

from app.models.schemas import SchematicData, Component
from app.data.components import COMPONENT_LIBRARY, COMPONENT_SPICE_MAP


# Pin orderings for SPICE netlist lines
_PIN_ORDER: dict[str, list[str]] = {
    "resistor": ["1", "2"],
    "capacitor": ["1", "2"],
    "inductor": ["1", "2"],
    "potentiometer": ["1", "2"],
    "voltage_source": ["+", "-"],
    "current_source": ["+", "-"],
    "ac_source": ["+", "-"],
    "battery": ["+", "-"],
    "diode": ["anode", "cathode"],
    "led": ["anode", "cathode"],
    "zener": ["anode", "cathode"],
    "schottky": ["anode", "cathode"],
    "npn": ["collector", "base", "emitter"],
    "pnp": ["collector", "base", "emitter"],
    "mosfet_n": ["drain", "gate", "source"],
    "mosfet_p": ["drain", "gate", "source"],
    "opamp": ["in+", "in-", "out"],
    "switch": ["1", "2"],
    "push_button": ["1", "2"],
    "ground": ["1"],
}

# Required properties per component type
_REQUIRED_PROPS: dict[str, list[str]] = {
    "resistor": ["value"],
    "capacitor": ["value"],
    "inductor": ["value"],
    "potentiometer": ["value"],
    "voltage_source": ["value"],
    "current_source": ["value"],
    "ac_source": ["value"],
    "battery": ["value"],
    "diode": ["model"],
    "led": ["model"],
    "zener": ["model"],
    "schottky": ["model"],
    "npn": ["model"],
    "pnp": ["model"],
    "mosfet_n": ["model"],
    "mosfet_p": ["model"],
    "switch": ["value"],
    "push_button": ["value"],
}

# Default property values (fallback if not specified)
_DEFAULT_PROPS: dict[str, dict[str, str]] = {
    "resistor": {"value": "1k"},
    "capacitor": {"value": "1u"},
    "inductor": {"value": "1m"},
    "potentiometer": {"value": "10k"},
    "voltage_source": {"value": "5", "type": "DC"},
    "current_source": {"value": "1m", "type": "DC"},
    "ac_source": {"value": "5", "type": "SIN", "freq": "1k"},
    "battery": {"value": "9", "type": "DC"},
    "diode": {"model": "D1N4148"},
    "led": {"model": "DLED"},
    "zener": {"model": "DZ5V1"},
    "schottky": {"model": "DSCHOTTKY"},
    "npn": {"model": "Q2N2222"},
    "pnp": {"model": "Q2N2907"},
    "mosfet_n": {"model": "NMOS", "W": "10u", "L": "1u"},
    "mosfet_p": {"model": "PMOS", "W": "10u", "L": "1u"},
    "opamp": {"gain": "100000"},
    "switch": {"value": "0.001"},
    "push_button": {"value": "1G"},
}

# SPICE model definitions to include in netlist
_MODEL_DEFS: dict[str, str] = {
    "DLED": ".model DLED D(IS=1e-20 N=1.8 BV=5 IBV=1u)",
    "DZ5V1": ".model DZ5V1 D(IS=1e-12 N=1 BV=5.1 IBV=5m)",
    "DSCHOTTKY": ".model DSCHOTTKY D(IS=1e-6 N=1.05 BV=40 RS=0.01)",
    "D1N4148": ".model D1N4148 D(IS=2.52e-9 RS=0.568 N=1.752 BV=100 IBV=100u)",
    "Q2N2222": ".model Q2N2222 NPN(IS=14.34f BF=255.9 VAF=74.03)",
    "Q2N2907": ".model Q2N2907 PNP(IS=650.6e-18 BF=231.7 VAF=116.4)",
    "NMOS": ".model NMOS NMOS(VTO=0.7 KP=110u W=10u L=1u)",
    "PMOS": ".model PMOS PMOS(VTO=-0.7 KP=50u W=10u L=1u)",
}


class _UnionFind:
    """Union-Find for grouping connected pins into nets."""

    def __init__(self):
        self._parent: dict[str, str] = {}

    def find(self, x: str) -> str:
        if x not in self._parent:
            self._parent[x] = x
        while self._parent[x] != x:
            self._parent[x] = self._parent[self._parent[x]]
            x = self._parent[x]
        return x

    def union(self, a: str, b: str):
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self._parent[ra] = rb

    def groups(self) -> dict[str, set[str]]:
        result: dict[str, set[str]] = {}
        for key in self._parent:
            root = self.find(key)
            result.setdefault(root, set()).add(key)
        return result


def _pin_key(component_label: str, pin_id: str) -> str:
    return f"{component_label}.{pin_id}"


def generate_netlist(
    schematic: SchematicData,
    analysis: str = "transient",
    params: dict[str, Any] | None = None,
) -> Tuple[str, List[str], List[str]]:
    """
    Convert a SchematicData to a SPICE netlist string.

    Returns: (netlist_string, warnings, errors)
    """
    warnings: list[str] = []
    errors: list[str] = []

    if not schematic.components:
        errors.append("Schematic has no components")
        return "", warnings, errors

    # Build component lookup by label/id
    comp_map: dict[str, Component] = {}
    for comp in schematic.components:
        key = comp.label or comp.id
        comp_map[key] = comp

    # --- Step 1: Build connectivity graph ---
    uf = _UnionFind()

    # Register all pins
    for comp in schematic.components:
        key = comp.label or comp.id
        pins = _PIN_ORDER.get(comp.type, ["1"])
        for pin in pins:
            uf.find(_pin_key(key, pin))

    # Connect pins via wires
    for wire in schematic.wires:
        if wire.fromComponent and wire.fromPin and wire.toComponent and wire.toPin:
            from_key = _pin_key(wire.fromComponent, wire.fromPin)
            to_key = _pin_key(wire.toComponent, wire.toPin)
            uf.union(from_key, to_key)

    # --- Step 2 & 3: Assign net names, identify ground ---
    groups = uf.groups()

    # Find which group(s) contain ground
    ground_roots: set[str] = set()
    for comp in schematic.components:
        if comp.type == "ground":
            gnd_label = comp.label or comp.id
            pins = _PIN_ORDER.get("ground", ["1"])
            for pin in pins:
                root = uf.find(_pin_key(gnd_label, pin))
                ground_roots.add(root)

    if not ground_roots:
        errors.append("No ground node found. Add a ground component to define node 0.")

    # Map each root -> net name
    net_counter = 1
    root_to_net: dict[str, str] = {}
    for root in groups:
        if root in ground_roots:
            root_to_net[root] = "0"
        else:
            root_to_net[root] = f"net{net_counter}"
            net_counter += 1

    def get_net(component_label: str, pin_id: str) -> str:
        root = uf.find(_pin_key(component_label, pin_id))
        return root_to_net.get(root, "0")

    # --- Step 4: Generate component lines ---
    lines: list[str] = ["* Fuse generated netlist", ""]

    # Track which models are needed
    models_needed: set[str] = set()

    # Check for floating pins
    for comp in schematic.components:
        if comp.type == "ground":
            continue
        key = comp.label or comp.id
        pins = _PIN_ORDER.get(comp.type)
        if not pins:
            continue
        for pin in pins:
            pk = _pin_key(key, pin)
            root = uf.find(pk)
            group = groups.get(root, {pk})
            if len(group) == 1:
                warnings.append(f"Floating pin: {key} pin {pin}")

    for comp in schematic.components:
        if comp.type == "ground":
            continue

        comp_label = comp.label or comp.id
        spice_prefix = COMPONENT_SPICE_MAP.get(comp.type)

        if spice_prefix is None:
            warnings.append(f"Skipping unsupported component type: '{comp.type}' on {comp_label}")
            continue

        pins = _PIN_ORDER.get(comp.type, ["1", "2"])
        nets = [get_net(comp_label, pin) for pin in pins]

        # Merge default props with user props
        defaults = _DEFAULT_PROPS.get(comp.type, {})
        props = {**defaults, **(comp.properties or {})}

        # Check required properties
        required = _REQUIRED_PROPS.get(comp.type, [])
        missing = [r for r in required if r not in props]
        if missing:
            errors.append(
                f"Component {comp_label} ({comp.type}) missing required properties: {', '.join(missing)}"
            )
            continue

        line = _format_component_line(comp.type, comp_label, nets, props, models_needed)
        if line:
            lines.append(line)

    if errors:
        return "\n".join(lines + [".end"]), warnings, errors

    # --- Step 5: Model definitions ---
    if models_needed:
        lines.append("")
        lines.append("* Model definitions")
        for model_name in sorted(models_needed):
            if model_name in _MODEL_DEFS:
                lines.append(_MODEL_DEFS[model_name])

    # --- Step 6: Analysis command ---
    lines.append("")
    p = params or {}
    analysis_line = _build_analysis_command(analysis, p)
    lines.append(analysis_line)

    # --- Step 7: Probe statements ---
    lines.append("")
    output_signals = get_output_signals(schematic, root_to_net, uf)
    if output_signals:
        probe_nodes = " ".join(f"V({s})" for s in output_signals)
        lines.append(f".probe {probe_nodes}")

    # --- Step 8: End ---
    lines.append("")
    lines.append(".end")

    return "\n".join(lines), warnings, errors


def _format_component_line(
    comp_type: str,
    label: str,
    nets: list[str],
    props: dict[str, Any],
    models_needed: set[str],
) -> str:
    nets_str = " ".join(nets)

    # Passive components (R, C, L) and switch types modeled as R
    if comp_type in ("resistor", "capacitor", "inductor", "potentiometer", "switch", "push_button"):
        return f"{label} {nets_str} {props['value']}"

    # Voltage sources (DC, AC, battery)
    elif comp_type in ("voltage_source", "battery"):
        src_type = props.get("type", "DC")
        value = props["value"]
        if src_type == "DC":
            return f"{label} {nets_str} DC {value}"
        elif src_type == "AC":
            return f"{label} {nets_str} AC {value}"
        elif src_type == "PULSE":
            v1 = props.get("v1", "0")
            v2 = props.get("v2", value)
            td = props.get("td", "0")
            tr = props.get("tr", "1n")
            tf = props.get("tf", "1n")
            pw = props.get("pw", "5m")
            per = props.get("per", "10m")
            return f"{label} {nets_str} PULSE({v1} {v2} {td} {tr} {tf} {pw} {per})"
        elif src_type == "SIN":
            voff = props.get("voff", "0")
            vamp = props.get("vamp", value)
            freq = props.get("freq", "1k")
            return f"{label} {nets_str} SIN({voff} {vamp} {freq})"
        else:
            return f"{label} {nets_str} DC {value}"

    elif comp_type == "ac_source":
        src_type = props.get("type", "SIN")
        value = props["value"]
        if src_type == "SIN":
            voff = props.get("voff", "0")
            freq = props.get("freq", "1k")
            return f"{label} {nets_str} SIN({voff} {value} {freq})"
        elif src_type == "AC":
            return f"{label} {nets_str} AC {value}"
        else:
            voff = props.get("voff", "0")
            freq = props.get("freq", "1k")
            return f"{label} {nets_str} SIN({voff} {value} {freq})"

    elif comp_type == "current_source":
        src_type = props.get("type", "DC")
        value = props["value"]
        if src_type == "DC":
            return f"{label} {nets_str} DC {value}"
        elif src_type == "AC":
            return f"{label} {nets_str} AC {value}"
        else:
            return f"{label} {nets_str} DC {value}"

    # Diode variants
    elif comp_type in ("diode", "led", "zener", "schottky"):
        model = props["model"]
        models_needed.add(model)
        return f"{label} {nets_str} {model}"

    # BJTs
    elif comp_type in ("npn", "pnp"):
        model = props["model"]
        models_needed.add(model)
        return f"{label} {nets_str} {model}"

    # MOSFETs (3-terminal: drain gate source)
    elif comp_type in ("mosfet_n", "mosfet_p"):
        model = props["model"]
        models_needed.add(model)
        w = props.get("W", "10u")
        l = props.get("L", "1u")
        return f"{label} {nets_str} {nets[2]} {model} W={w} L={l}"

    # Op-amp as VCVS (E source): Ename out 0 in+ in- gain
    elif comp_type == "opamp":
        gain = props.get("gain", "100000")
        # nets = [in+_net, in-_net, out_net]
        inp_net = nets[0]
        inn_net = nets[1]
        out_net = nets[2]
        return f"{label} {out_net} 0 {inp_net} {inn_net} {gain}"

    return ""


def _build_analysis_command(analysis: str, params: dict[str, Any]) -> str:
    if analysis == "transient":
        step = params.get("step", "1us")
        stop_time = params.get("stop_time", "10ms")
        return f".tran {step} {stop_time}"
    elif analysis == "dc":
        source = params.get("source", "V1")
        start = params.get("start", "0")
        stop = params.get("stop", "5")
        step = params.get("step", "0.01")
        return f".dc {source} {start} {stop} {step}"
    elif analysis == "ac":
        variation = params.get("variation", "dec")
        points = params.get("points", "10")
        fstart = params.get("fstart", "1")
        fstop = params.get("fstop", "1Meg")
        return f".ac {variation} {points} {fstart} {fstop}"
    else:
        return f".tran 1us 10ms"


def get_output_signals(
    schematic: SchematicData,
    root_to_net: dict[str, str] | None = None,
    uf: _UnionFind | None = None,
) -> List[str]:
    """
    Auto-detect interesting signals to probe.
    """
    if root_to_net is None or uf is None:
        return []

    interesting_nets: set[str] = set()

    for comp in schematic.components:
        if comp.type == "ground":
            continue

        label = comp.label or comp.id

        # Probe outputs of active devices
        if comp.type in ("npn", "pnp"):
            net = root_to_net.get(uf.find(_pin_key(label, "collector")), "")
            if net and net != "0":
                interesting_nets.add(net)
        elif comp.type in ("mosfet_n", "mosfet_p"):
            net = root_to_net.get(uf.find(_pin_key(label, "drain")), "")
            if net and net != "0":
                interesting_nets.add(net)
        elif comp.type == "opamp":
            net = root_to_net.get(uf.find(_pin_key(label, "out")), "")
            if net and net != "0":
                interesting_nets.add(net)
        elif comp.type in ("voltage_source", "battery", "ac_source"):
            net = root_to_net.get(uf.find(_pin_key(label, "+")), "")
            if net and net != "0":
                interesting_nets.add(net)
        elif comp.type in ("led", "zener", "schottky", "diode"):
            net = root_to_net.get(uf.find(_pin_key(label, "anode")), "")
            if net and net != "0":
                interesting_nets.add(net)

    # If no active devices found, probe all non-ground nets connected to 2+ components
    if not interesting_nets:
        groups = uf.groups()
        for root, members in groups.items():
            net = root_to_net.get(root, "")
            if net == "0" or not net:
                continue
            components_in_net = set()
            for member in members:
                comp_label = member.split(".")[0]
                components_in_net.add(comp_label)
            if len(components_in_net) >= 2:
                interesting_nets.add(net)

    return sorted(interesting_nets)
