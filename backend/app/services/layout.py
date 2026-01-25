"""
Auto-layout engine for circuit schematics.

Uses a graph-based approach to position components following EE conventions:
- Sources on the left (layer 0)
- Signal flow left-to-right
- Ground at the bottom
- Barycenter heuristic for row ordering to minimize edge crossings
"""

from collections import defaultdict, deque
from typing import Dict, List, Optional, Set, Tuple

from app.models.schemas import Component, SchematicData, Position, Wire


# Layout constants
GRID_SPACING_X = 200  # pixels between columns
GRID_SPACING_Y = 150  # pixels between rows
ORIGIN_X = 200        # left margin
ORIGIN_Y = 200        # top margin

# Component classification
SOURCES = {"voltage_source", "current_source", "ac_source", "battery"}
GROUNDS = {"ground"}


def _resolve_component(
    identifier: str, components: List[Component]
) -> Optional[Component]:
    """Find a component by id or label."""
    for comp in components:
        if comp.id == identifier or comp.label == identifier:
            return comp
    return None


def _build_adjacency(
    components: List[Component], wires: List[Wire]
) -> Dict[str, List[Tuple[str, str, str, str]]]:
    """
    Build adjacency list from components and wires.

    Returns: comp_id -> [(neighbor_id, from_pin, to_pin, wire_direction), ...]
    where wire_direction indicates which end of the wire this component is on.
    """
    adjacency: Dict[str, List[Tuple[str, str, str, str]]] = defaultdict(list)

    for comp in components:
        adjacency.setdefault(comp.id, [])

    for wire in wires:
        from_comp = _resolve_component(wire.fromComponent or "", components)
        to_comp = _resolve_component(wire.toComponent or "", components)

        if from_comp and to_comp and from_comp.id != to_comp.id:
            adjacency[from_comp.id].append(
                (to_comp.id, wire.fromPin or "", wire.toPin or "", "out")
            )
            adjacency[to_comp.id].append(
                (from_comp.id, wire.toPin or "", wire.fromPin or "", "in")
            )

    return adjacency


def _compute_layers(
    components: List[Component],
    adjacency: Dict[str, List[Tuple[str, str, str, str]]],
) -> Dict[str, int]:
    """
    Assign each component to a layer (column) using BFS from sources.

    Sources are placed at layer 0. Each BFS hop assigns the next layer.
    Ground components are placed in the same layer as their connected neighbor.
    Disconnected components get their own layers at the end.
    """
    layers: Dict[str, int] = {}
    visited: Set[str] = set()

    # Identify sources and grounds
    source_ids = [c.id for c in components if c.type in SOURCES]
    ground_ids = {c.id for c in components if c.type in GROUNDS}

    # BFS from each source
    queue: deque[Tuple[str, int]] = deque()

    for sid in source_ids:
        if sid not in visited:
            layers[sid] = 0
            visited.add(sid)
            queue.append((sid, 0))

    # If no sources found, start from the first component
    if not source_ids:
        for comp in components:
            if comp.id not in ground_ids:
                layers[comp.id] = 0
                visited.add(comp.id)
                queue.append((comp.id, 0))
                break

    while queue:
        node_id, layer = queue.popleft()
        for neighbor_id, _, _, _ in adjacency.get(node_id, []):
            if neighbor_id not in visited:
                visited.add(neighbor_id)
                # Ground components: place in same layer as neighbor
                if neighbor_id in ground_ids:
                    layers[neighbor_id] = layer
                else:
                    layers[neighbor_id] = layer + 1
                queue.append((neighbor_id, layers[neighbor_id]))

    # Handle disconnected components
    next_layer = max(layers.values(), default=-1) + 1
    for comp in components:
        if comp.id not in layers:
            layers[comp.id] = next_layer
            next_layer += 1

    return layers


def _assign_rows(
    components: List[Component],
    layers: Dict[str, int],
    adjacency: Dict[str, List[Tuple[str, str, str, str]]],
) -> Dict[str, int]:
    """
    Assign rows within each layer using the barycenter heuristic.

    Ground components are pushed to the bottom of their layer.
    """
    ground_ids = {c.id for c in components if c.type in GROUNDS}

    # Group components by layer
    layer_groups: Dict[int, List[str]] = defaultdict(list)
    for comp in components:
        layer_groups[layers[comp.id]].append(comp.id)

    rows: Dict[str, int] = {}
    max_layer = max(layers.values(), default=0)

    # Process layer 0 first: assign rows sequentially
    if 0 in layer_groups:
        non_ground = [cid for cid in layer_groups[0] if cid not in ground_ids]
        grounds = [cid for cid in layer_groups[0] if cid in ground_ids]

        for i, cid in enumerate(non_ground):
            rows[cid] = i

        # Place grounds below all others in this layer
        ground_start = len(non_ground)
        for i, cid in enumerate(grounds):
            rows[cid] = ground_start + i

    # Process subsequent layers using barycenter
    for layer_idx in range(1, max_layer + 1):
        if layer_idx not in layer_groups:
            continue

        comp_ids = layer_groups[layer_idx]
        non_ground = [cid for cid in comp_ids if cid not in ground_ids]
        grounds = [cid for cid in comp_ids if cid in ground_ids]

        # Compute barycenter for each non-ground component
        barycenters: List[Tuple[float, str]] = []
        for cid in non_ground:
            neighbor_rows = []
            for neighbor_id, _, _, _ in adjacency.get(cid, []):
                if neighbor_id in rows:
                    neighbor_rows.append(rows[neighbor_id])
            if neighbor_rows:
                bary = sum(neighbor_rows) / len(neighbor_rows)
            else:
                bary = 0.0
            barycenters.append((bary, cid))

        # Sort by barycenter value
        barycenters.sort(key=lambda x: x[0])

        # Assign rows
        for i, (_, cid) in enumerate(barycenters):
            rows[cid] = i

        # Place grounds below
        ground_start = len(non_ground)
        for i, cid in enumerate(grounds):
            rows[cid] = ground_start + i

    return rows


def _choose_rotation(
    comp: Component,
    comp_layer: int,
    comp_row: int,
    adjacency: Dict[str, List[Tuple[str, str, str, str]]],
    positions: Dict[str, Tuple[int, int]],
) -> int:
    """
    Choose optimal rotation for a component based on neighbor positions.

    Rules:
    - Sources (voltage_source, etc.): rotation=0 (pins top/bottom match +/- convention)
    - Ground: rotation=0 (pin on top)
    - Passives with neighbors in different layers: rotation=0 (horizontal pins)
    - Passives with neighbors in same layer: rotation=90 (vertical pins)
    - Active devices: rotation=0
    """
    if comp.type in SOURCES:
        # Check if all neighbors are to the right (same row)
        neighbors = adjacency.get(comp.id, [])
        if neighbors:
            all_horizontal = all(
                positions.get(n_id, (0, 0))[1] == comp_row
                for n_id, _, _, _ in neighbors
                if n_id in positions
            )
            if all_horizontal:
                return 90  # Rotate source for horizontal flow
        return 0

    if comp.type in GROUNDS:
        return 0

    # For passives: check if connection is primarily horizontal or vertical
    neighbors = adjacency.get(comp.id, [])
    if not neighbors:
        return 0

    # Count neighbors in same layer vs different layers
    same_layer = 0
    diff_layer = 0
    for n_id, _, _, _ in neighbors:
        if n_id in positions:
            n_layer, _ = positions[n_id]
            if n_layer == comp_layer:
                same_layer += 1
            else:
                diff_layer += 1

    # If primarily vertical connections (same layer), rotate 90 degrees
    if same_layer > diff_layer:
        return 90

    return 0


def _grid_to_pixel(layer: int, row: int) -> Position:
    """Convert grid (layer, row) to canvas pixel position."""
    return Position(
        x=ORIGIN_X + layer * GRID_SPACING_X,
        y=ORIGIN_Y + row * GRID_SPACING_Y,
    )


def auto_layout(schematic: SchematicData) -> SchematicData:
    """
    Perform auto-layout on the schematic.

    Builds a connectivity graph, assigns topological layers via BFS from
    sources, orders rows within layers using the barycenter heuristic,
    chooses rotations, and converts to pixel coordinates.

    Returns a new SchematicData with updated positions and rotations.
    Wires are returned unchanged (frontend handles routing from new positions).
    """
    if not schematic.components:
        return schematic

    adjacency = _build_adjacency(schematic.components, schematic.wires)
    layers = _compute_layers(schematic.components, adjacency)
    rows = _assign_rows(schematic.components, layers, adjacency)

    # Build positions lookup for rotation calculation
    positions: Dict[str, Tuple[int, int]] = {}
    for comp in schematic.components:
        positions[comp.id] = (layers.get(comp.id, 0), rows.get(comp.id, 0))

    updated_components: List[Component] = []
    for comp in schematic.components:
        layer = layers.get(comp.id, 0)
        row = rows.get(comp.id, 0)
        rotation = _choose_rotation(comp, layer, row, adjacency, positions)
        position = _grid_to_pixel(layer, row)

        updated_components.append(
            Component(
                id=comp.id,
                type=comp.type,
                position=position,
                rotation=rotation,
                properties=comp.properties,
                label=comp.label,
            )
        )

    return SchematicData(
        components=updated_components,
        wires=schematic.wires,
        metadata=schematic.metadata,
    )
