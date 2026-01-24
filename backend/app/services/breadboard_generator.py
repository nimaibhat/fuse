from typing import Dict, List, Set, Tuple, Optional

from ..models.schemas import SchematicData, Component, Wire
from ..models.schemas import (
    BreadboardLayout, BreadboardComponent, BreadboardWire,
    BreadboardHole, BreadboardComponentType, WireColor,
)


class BreadboardPlanner:
    def __init__(self):
        self.occupied: Set[Tuple[str, int]] = set()
        self.current_col: int = 10  # Start further right for readability
        self.col_spacing: int = 4   # Space between components

    def is_free(self, row: str, col: int) -> bool:
        return (row, col) not in self.occupied

    def occupy(self, row: str, col: int):
        self.occupied.add((row, col))

    def find_free_col(self, width: int, rows: List[str]) -> int:
        """Find a free span of columns for the given rows."""
        col = self.current_col
        while col + width < 60:
            if all(self.is_free(r, c) for r in rows for c in range(col, col + width)):
                return col
            col += 1
        return self.current_col

    def advance(self, past_col: int):
        """Move current_col past the placed component with spacing."""
        self.current_col = max(self.current_col, past_col + self.col_spacing)

    def place_resistor(self, comp: Component, label: str) -> BreadboardComponent:
        width = 6  # Wider for visibility
        col = self.find_free_col(width, ["d"])
        for c in range(col, col + width):
            self.occupy("d", c)
        self.advance(col + width)
        return BreadboardComponent(
            id=comp.id,
            type=BreadboardComponentType.RESISTOR,
            label=label,
            value=str(comp.properties.get("resistance", comp.properties.get("value", ""))),
            pins=[BreadboardHole(row="d", col=col), BreadboardHole(row="d", col=col + width - 1)],
        )

    def place_led(self, comp: Component, label: str) -> BreadboardComponent:
        """Place LED spanning the center gap (anode in row e, cathode in row f)."""
        col = self.find_free_col(1, ["e", "f"])
        self.occupy("e", col)
        self.occupy("f", col)
        self.advance(col + 1)
        return BreadboardComponent(
            id=comp.id,
            type=BreadboardComponentType.LED,
            label=label,
            pins=[BreadboardHole(row="e", col=col), BreadboardHole(row="f", col=col)],
            color=str(comp.properties.get("color", "red")),
        )

    def place_capacitor(self, comp: Component, label: str) -> BreadboardComponent:
        width = 4
        col = self.find_free_col(width, ["d"])
        for c in range(col, col + width):
            self.occupy("d", c)
        self.advance(col + width)
        return BreadboardComponent(
            id=comp.id,
            type=BreadboardComponentType.CAPACITOR,
            label=label,
            value=str(comp.properties.get("capacitance", comp.properties.get("value", ""))),
            pins=[BreadboardHole(row="d", col=col), BreadboardHole(row="d", col=col + width - 1)],
        )

    def place_transistor(self, comp: Component, label: str) -> BreadboardComponent:
        col = self.find_free_col(3, ["e", "f"])
        for c in range(col, col + 3):
            self.occupy("e", c)
        self.advance(col + 3)
        return BreadboardComponent(
            id=comp.id,
            type=BreadboardComponentType.TRANSISTOR,
            label=label,
            pins=[
                BreadboardHole(row="e", col=col),
                BreadboardHole(row="e", col=col + 1),
                BreadboardHole(row="e", col=col + 2),
            ],
            pin_labels=["B", "C", "E"] if "npn" in comp.type else ["B", "E", "C"],
        )

    def place_diode(self, comp: Component, label: str) -> BreadboardComponent:
        """Place diode spanning the center gap like an LED."""
        col = self.find_free_col(1, ["e", "f"])
        self.occupy("e", col)
        self.occupy("f", col)
        self.advance(col + 1)
        return BreadboardComponent(
            id=comp.id,
            type=BreadboardComponentType.DIODE,
            label=label,
            pins=[BreadboardHole(row="e", col=col), BreadboardHole(row="f", col=col)],
        )

    def place_mcu(self, comp: Component, label: str) -> BreadboardComponent:
        width = 14
        col = self.find_free_col(width, ["e", "f"])
        pins = []
        for i in range(14):
            self.occupy("e", col + i)
            self.occupy("f", col + i)
            pins.append(BreadboardHole(row="e", col=col + i))
        for i in range(13, -1, -1):
            pins.append(BreadboardHole(row="f", col=col + i))
        self.advance(col + width)
        return BreadboardComponent(
            id=comp.id,
            type=BreadboardComponentType.MCU,
            label=label,
            pins=pins,
            pin_labels=[
                "RST", "D0", "D1", "D2", "D3", "D4", "VCC", "GND",
                "X1", "X2", "D5", "D6", "D7", "D8",
                "D9", "D10", "D11", "D12", "D13", "AVCC",
                "AREF", "GND", "A0", "A1", "A2", "A3", "A4", "A5",
            ],
        )

    def place_button(self, comp: Component, label: str) -> BreadboardComponent:
        col = self.find_free_col(2, ["e", "f"])
        self.occupy("e", col)
        self.occupy("e", col + 1)
        self.occupy("f", col)
        self.occupy("f", col + 1)
        self.advance(col + 2)
        return BreadboardComponent(
            id=comp.id,
            type=BreadboardComponentType.BUTTON,
            label=label,
            pins=[
                BreadboardHole(row="e", col=col),
                BreadboardHole(row="e", col=col + 1),
                BreadboardHole(row="f", col=col),
                BreadboardHole(row="f", col=col + 1),
            ],
        )


def generate_breadboard_layout(schematic: SchematicData) -> BreadboardLayout:
    planner = BreadboardPlanner()
    components: List[BreadboardComponent] = []
    wires: List[BreadboardWire] = []
    wire_id = 0

    pin_to_hole: Dict[str, BreadboardHole] = {}
    power_sources: List[Component] = []

    # First pass: identify power sources
    for comp in schematic.components:
        ctype = comp.type.lower()
        if ctype in ("voltage_source", "battery", "ac_source", "current_source"):
            power_sources.append(comp)

    # Place physical components (skip power sources and grounds - they become rail connections)
    for comp in schematic.components:
        bb_comp: Optional[BreadboardComponent] = None
        ctype = comp.type.lower()
        label = comp.label or comp.id

        if ctype in ("voltage_source", "battery", "ac_source", "current_source", "ground"):
            # Power/ground are represented by rail connections, not physical components
            continue

        if ctype in ("resistor", "potentiometer"):
            bb_comp = planner.place_resistor(comp, label)
            # Map both by id and label, with multiple pin name variants
            for key_base in (comp.id, label):
                pin_to_hole[f"{key_base}.1"] = bb_comp.pins[0]
                pin_to_hole[f"{key_base}.2"] = bb_comp.pins[1]
                pin_to_hole[f"{key_base}.pin1"] = bb_comp.pins[0]
                pin_to_hole[f"{key_base}.pin2"] = bb_comp.pins[1]

        elif ctype == "led":
            bb_comp = planner.place_led(comp, label)
            for key_base in (comp.id, label):
                pin_to_hole[f"{key_base}.anode"] = bb_comp.pins[0]
                pin_to_hole[f"{key_base}.cathode"] = bb_comp.pins[1]
                pin_to_hole[f"{key_base}.1"] = bb_comp.pins[0]
                pin_to_hole[f"{key_base}.2"] = bb_comp.pins[1]
                pin_to_hole[f"{key_base}.positive"] = bb_comp.pins[0]
                pin_to_hole[f"{key_base}.negative"] = bb_comp.pins[1]

        elif ctype == "capacitor":
            bb_comp = planner.place_capacitor(comp, label)
            for key_base in (comp.id, label):
                pin_to_hole[f"{key_base}.1"] = bb_comp.pins[0]
                pin_to_hole[f"{key_base}.2"] = bb_comp.pins[1]
                pin_to_hole[f"{key_base}.pin1"] = bb_comp.pins[0]
                pin_to_hole[f"{key_base}.pin2"] = bb_comp.pins[1]

        elif ctype in ("diode", "zener", "schottky"):
            bb_comp = planner.place_diode(comp, label)
            for key_base in (comp.id, label):
                pin_to_hole[f"{key_base}.anode"] = bb_comp.pins[0]
                pin_to_hole[f"{key_base}.cathode"] = bb_comp.pins[1]
                pin_to_hole[f"{key_base}.1"] = bb_comp.pins[0]
                pin_to_hole[f"{key_base}.2"] = bb_comp.pins[1]

        elif ctype in ("npn", "pnp"):
            bb_comp = planner.place_transistor(comp, label)
            for key_base in (comp.id, label):
                pin_to_hole[f"{key_base}.base"] = bb_comp.pins[0]
                pin_to_hole[f"{key_base}.collector"] = bb_comp.pins[1]
                pin_to_hole[f"{key_base}.emitter"] = bb_comp.pins[2]
                pin_to_hole[f"{key_base}.1"] = bb_comp.pins[0]
                pin_to_hole[f"{key_base}.2"] = bb_comp.pins[1]
                pin_to_hole[f"{key_base}.3"] = bb_comp.pins[2]

        elif ctype == "atmega328p":
            bb_comp = planner.place_mcu(comp, label)
            pin_names = [
                "RST", "D0", "D1", "D2", "D3", "D4", "VCC", "GND",
                "X1", "X2", "D5", "D6", "D7", "D8",
                "D9", "D10", "D11", "D12", "D13", "AVCC",
                "AREF", "GND2", "A0", "A1", "A2", "A3", "A4", "A5",
            ]
            for i, pname in enumerate(pin_names):
                if i < len(bb_comp.pins):
                    for key_base in (comp.id, label):
                        pin_to_hole[f"{key_base}.{pname}"] = bb_comp.pins[i]

        elif ctype in ("switch", "push_button"):
            bb_comp = planner.place_button(comp, label)
            for key_base in (comp.id, label):
                pin_to_hole[f"{key_base}.1"] = bb_comp.pins[0]
                pin_to_hole[f"{key_base}.2"] = bb_comp.pins[2]

        if bb_comp:
            components.append(bb_comp)

    # Build net map: figure out which component pins are connected
    # Each wire connects fromComponent.fromPin to toComponent.toPin
    nets: Dict[str, List[str]] = {}  # net_id -> list of comp_id.pin keys
    pin_to_net: Dict[str, str] = {}
    net_counter = 0

    for wire in schematic.wires:
        from_key = f"{wire.fromComponent}.{wire.fromPin}"
        to_key = f"{wire.toComponent}.{wire.toPin}"

        from_net = pin_to_net.get(from_key)
        to_net = pin_to_net.get(to_key)

        if from_net and to_net:
            if from_net != to_net:
                # Merge nets
                for pin in nets[to_net]:
                    pin_to_net[pin] = from_net
                nets[from_net].extend(nets[to_net])
                del nets[to_net]
        elif from_net:
            nets[from_net].append(to_key)
            pin_to_net[to_key] = from_net
        elif to_net:
            nets[to_net].append(from_key)
            pin_to_net[from_key] = to_net
        else:
            net_name = f"net{net_counter}"
            net_counter += 1
            nets[net_name] = [from_key, to_key]
            pin_to_net[from_key] = net_name
            pin_to_net[to_key] = net_name

    # Identify power and ground nets
    power_net_ids: Set[str] = set()
    ground_net_ids: Set[str] = set()

    for comp in power_sources:
        comp_label = comp.label or comp.id
        # Try all combinations of id/label and pin name variants
        pos_pins = ("+", "positive", "1", "pin1", "plus")
        neg_pins = ("-", "negative", "2", "pin2", "minus")

        for base in (comp.id, comp_label):
            for pname in pos_pins:
                key = f"{base}.{pname}"
                if key in pin_to_net:
                    power_net_ids.add(pin_to_net[key])
            for pname in neg_pins:
                key = f"{base}.{pname}"
                if key in pin_to_net:
                    ground_net_ids.add(pin_to_net[key])

    for gnd_comp in schematic.components:
        if gnd_comp.type.lower() != "ground":
            continue
        gnd_label = gnd_comp.label or gnd_comp.id
        for base in (gnd_comp.id, gnd_label):
            for pin_name in ("1", "gnd", "ground", "pin1"):
                key = f"{base}.{pin_name}"
                if key in pin_to_net:
                    ground_net_ids.add(pin_to_net[key])

    # Generate wires: connect pins on the same net
    signal_colors = [WireColor.BLUE, WireColor.GREEN, WireColor.YELLOW, WireColor.ORANGE, WireColor.WHITE]
    color_idx = 0

    connected_pairs: Set[Tuple[str, str]] = set()

    for net_id, pins in nets.items():
        # Determine wire color
        if net_id in power_net_ids:
            color = WireColor.RED
        elif net_id in ground_net_ids:
            color = WireColor.BLACK
        else:
            color = signal_colors[color_idx % len(signal_colors)]
            color_idx += 1

        # Get holes for pins on this net (only physical component pins)
        net_holes: List[Tuple[str, BreadboardHole]] = []
        for pin_key in pins:
            if pin_key in pin_to_hole:
                net_holes.append((pin_key, pin_to_hole[pin_key]))

        # For power nets: connect component pins to the top+ rail
        if net_id in power_net_ids:
            for pin_key, hole in net_holes:
                # Wire from the component pin up to the power rail at the same column
                rail_hole = BreadboardHole(row="top+", col=hole.col)
                pair_key = (f"{hole.row}{hole.col}", f"top+{hole.col}")
                if pair_key not in connected_pairs:
                    wires.append(BreadboardWire(
                        id=f"w{wire_id}",
                        start=hole,
                        end=rail_hole,
                        color=WireColor.RED,
                    ))
                    wire_id += 1
                    connected_pairs.add(pair_key)
            continue

        # For ground nets: connect component pins to the top- rail
        if net_id in ground_net_ids:
            for pin_key, hole in net_holes:
                rail_hole = BreadboardHole(row="top-", col=hole.col)
                pair_key = (f"{hole.row}{hole.col}", f"top-{hole.col}")
                if pair_key not in connected_pairs:
                    wires.append(BreadboardWire(
                        id=f"w{wire_id}",
                        start=hole,
                        end=rail_hole,
                        color=WireColor.BLACK,
                    ))
                    wire_id += 1
                    connected_pairs.add(pair_key)
            continue

        # For signal nets: connect pins in chain
        if len(net_holes) < 2:
            continue

        # Sort by column for clean routing
        net_holes.sort(key=lambda x: x[1].col)

        for i in range(len(net_holes) - 1):
            h1 = net_holes[i][1]
            h2 = net_holes[i + 1][1]

            # Skip if same column and same strip (already connected)
            if h1.col == h2.col:
                if h1.row in "abcde" and h2.row in "abcde":
                    continue
                if h1.row in "fghij" and h2.row in "fghij":
                    continue

            # If different columns but same strip section, route via shared row
            # Use a jumper wire through an intermediate row in the same strip
            if h1.row in "abcde" and h2.row in "abcde":
                # Both in top strip - wire along row "a" for visibility
                wires.append(BreadboardWire(
                    id=f"w{wire_id}",
                    start=BreadboardHole(row="a", col=h1.col),
                    end=BreadboardHole(row="a", col=h2.col),
                    color=color,
                ))
                wire_id += 1
            elif h1.row in "fghij" and h2.row in "fghij":
                # Both in bottom strip - wire along row "j"
                wires.append(BreadboardWire(
                    id=f"w{wire_id}",
                    start=BreadboardHole(row="j", col=h1.col),
                    end=BreadboardHole(row="j", col=h2.col),
                    color=color,
                ))
                wire_id += 1
            else:
                # Across the gap or different strips - direct wire
                wires.append(BreadboardWire(
                    id=f"w{wire_id}",
                    start=h1,
                    end=h2,
                    color=color,
                ))
                wire_id += 1

    # Determine VCC voltage from power sources
    vcc = 5.0
    for comp in power_sources:
        v = comp.properties.get("voltage", comp.properties.get("value", 5))
        try:
            vcc = float(v)
        except (ValueError, TypeError):
            pass
        break

    return BreadboardLayout(
        components=components,
        wires=wires,
        vcc_voltage=vcc,
        notes="Red wires = VCC (top + rail), Black = GND (top − rail), Colored = signal connections.",
    )
