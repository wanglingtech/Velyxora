import type { SqlSchemaResult, SqlTable } from './sqlSchema';

export const SQL_DIAGRAM = {
  cardWidth: 288,
  headerHeight: 42,
  rowHeight: 24,
  footerSpace: 10,
  gapX: 96,
  gapY: 24,
  margin: 28,
} as const;

export interface DiagramTablePosition {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  columnCount: number;
}

export interface DiagramEdge {
  relationshipId: string;
  referencedTableId: string;
  referencingTableId: string;
  path: string;
  label: { x: number; y: number };
  selfReference: boolean;
}

export interface DiagramLayout {
  width: number;
  height: number;
  tables: Record<string, DiagramTablePosition>;
  edges: DiagramEdge[];
  levels: Record<string, number>;
}

export const tableKey = (schema: string, name: string): string =>
  `${schema.toLowerCase()}.${name.toLowerCase()}`;

function columnAnchorY(table: DiagramTablePosition, columnIndex: number): number {
  const clamped = Math.max(0, Math.min(columnIndex, Math.max(0, table.columnCount - 1)));
  return table.y + SQL_DIAGRAM.headerHeight + clamped * SQL_DIAGRAM.rowHeight + SQL_DIAGRAM.rowHeight / 2;
}

function averageAnchorY(table: DiagramTablePosition, indexes: number[]): number {
  if (!indexes.length) return columnAnchorY(table, 0);
  let total = 0;
  for (const index of indexes) total += columnAnchorY(table, index);
  return total / indexes.length;
}

function tableHeight(table: SqlTable): number {
  return SQL_DIAGRAM.headerHeight + Math.max(1, table.columns.length) * SQL_DIAGRAM.rowHeight + SQL_DIAGRAM.footerSpace;
}

/**
 * Deterministic layered layout: tables referenced by foreign keys stay to the
 * left of the tables that reference them. Cycles are placed safely instead of
 * looping forever, and the output is pure so it can be unit-tested.
 */
export function buildDiagramLayout(result: SqlSchemaResult): DiagramLayout {
  const tablesById = new Map<string, SqlTable>();
  for (const table of result.tables) tablesById.set(table.id, table);
  const resolveId = (schema: string, name: string) => {
    const exact = tableKey(schema, name);
    if (tablesById.has(exact)) return exact;
    const match = result.tables.find((table) => table.name.toLowerCase() === name.toLowerCase());
    return match?.id ?? exact;
  };

  const adjacency = new Map<string, Set<string>>();
  const indegree = new Map<string, number>();
  for (const table of result.tables) {
    adjacency.set(table.id, new Set());
    indegree.set(table.id, 0);
  }
  for (const relationship of result.relationships) {
    const referencedId = resolveId(relationship.referencedSchema, relationship.referencedTable);
    const referencingId = resolveId(relationship.schema, relationship.table);
    if (!tablesById.has(referencedId) || !tablesById.has(referencingId)) continue;
    if (referencedId === referencingId) continue;
    const targets = adjacency.get(referencedId)!;
    if (targets.has(referencingId)) continue;
    targets.add(referencingId);
    indegree.set(referencingId, (indegree.get(referencingId) ?? 0) + 1);
  }

  const levels: Record<string, number> = {};
  const queue = result.tables
    .filter((table) => (indegree.get(table.id) ?? 0) === 0)
    .map((table) => table.id)
    .sort((a, b) => a.localeCompare(b));
  for (const id of queue) levels[id] = 0;
  let cursor = 0;
  while (cursor < queue.length) {
    const id = queue[cursor];
    cursor += 1;
    const currentLevel = levels[id] ?? 0;
    for (const next of [...(adjacency.get(id) ?? [])].sort((a, b) => a.localeCompare(b))) {
      levels[next] = Math.max(levels[next] ?? 0, currentLevel + 1);
      const remaining = (indegree.get(next) ?? 0) - 1;
      indegree.set(next, remaining);
      if (remaining === 0) queue.push(next);
    }
  }
  // Nodes left in a cycle keep level 0 but still receive a slot below.
  for (const table of result.tables) {
    if (levels[table.id] === undefined) levels[table.id] = 0;
  }

  const columns = new Map<number, SqlTable[]>();
  for (const table of result.tables) {
    const level = levels[table.id];
    const bucket = columns.get(level) ?? [];
    bucket.push(table);
    columns.set(level, bucket);
  }

  const positions: Record<string, DiagramTablePosition> = {};
  let maxRight = 0;
  let maxBottom = 0;
  for (const level of [...columns.keys()].sort((a, b) => a - b)) {
    const bucket = columns.get(level)!;
    bucket.sort((a, b) => a.schema.localeCompare(b.schema) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    let y = SQL_DIAGRAM.margin;
    const x = SQL_DIAGRAM.margin + level * (SQL_DIAGRAM.cardWidth + SQL_DIAGRAM.gapX);
    for (const table of bucket) {
      const height = tableHeight(table);
      positions[table.id] = {
        id: table.id,
        x,
        y,
        width: SQL_DIAGRAM.cardWidth,
        height,
        columnCount: Math.max(1, table.columns.length),
      };
      y += height + SQL_DIAGRAM.gapY;
      maxRight = Math.max(maxRight, x + SQL_DIAGRAM.cardWidth);
      maxBottom = Math.max(maxBottom, y - SQL_DIAGRAM.gapY);
    }
  }

  const edges: DiagramEdge[] = [];
  for (const relationship of result.relationships) {
    const referencedTableId = resolveId(relationship.referencedSchema, relationship.referencedTable);
    const referencingTableId = resolveId(relationship.schema, relationship.table);
    const referenced = positions[referencedTableId];
    const referencing = positions[referencingTableId];
    if (!referenced || !referencing) continue;
    const referencedColumns = relationship.referencedColumns
      .map((column) => result.tables.find((table) => table.id === referencedTableId)?.columns.findIndex((entry) => entry.name.toLowerCase() === column.toLowerCase()) ?? -1)
      .filter((index) => index >= 0);
    const referencingColumns = relationship.columns
      .map((column) => result.tables.find((table) => table.id === referencingTableId)?.columns.findIndex((entry) => entry.name.toLowerCase() === column.toLowerCase()) ?? -1)
      .filter((index) => index >= 0);
    const selfReference = referencedTableId === referencingTableId;

    if (selfReference) {
      const table = positions[referencingTableId];
      const startY = averageAnchorY(table, referencingColumns);
      const endY = averageAnchorY(table, referencedColumns);
      const startX = table.x + table.width;
      const endX = table.x + table.width;
      const spread = 44;
      const endOffsetY = Math.abs(endY - startY) < 12
        ? Math.min(table.y + table.height - 6, endY + 18)
        : endY;
      const midY = (startY + endOffsetY) / 2;
      const path = `M ${startX} ${startY} C ${startX + spread} ${startY}, ${endX + spread} ${endOffsetY}, ${endX} ${endOffsetY}`;
      edges.push({
        relationshipId: relationship.id,
        referencedTableId,
        referencingTableId,
        path,
        label: { x: startX + spread + 22, y: midY },
        selfReference: true,
      });
      maxRight = Math.max(maxRight, startX + spread + 54);
      continue;
    }

    const startY = averageAnchorY(referenced, referencedColumns);
    const endY = averageAnchorY(referencing, referencingColumns);
    let startX: number;
    let endX: number;
    let c1x: number;
    let c2x: number;
    let labelX: number;
    if (referenced.x <= referencing.x) {
      startX = referenced.x + referenced.width;
      endX = referencing.x;
      const distance = Math.max(48, (endX - startX) * 0.5);
      c1x = startX + distance;
      c2x = endX - distance;
      labelX = (startX + 3 * c1x + 3 * c2x + endX) / 8;
    } else {
      startX = referenced.x;
      endX = referencing.x + referencing.width;
      const distance = Math.max(48, (startX - endX) * 0.5);
      c1x = startX - distance;
      c2x = endX + distance;
      labelX = (startX + 3 * c1x + 3 * c2x + endX) / 8;
      maxRight = Math.max(maxRight, referencing.x + referencing.width);
    }
    const labelY = (startY + endY) / 2;
    const path = `M ${startX} ${startY} C ${c1x} ${startY}, ${c2x} ${endY}, ${endX} ${endY}`;
    edges.push({
      relationshipId: relationship.id,
      referencedTableId,
      referencingTableId,
      path,
      label: { x: labelX, y: labelY },
      selfReference: false,
    });
  }

  return {
    width: Math.max(0, maxRight > 0 ? maxRight + SQL_DIAGRAM.margin : 0),
    height: Math.max(0, maxBottom > 0 ? maxBottom + SQL_DIAGRAM.margin : 0),
    tables: positions,
    edges,
    levels,
  };
}
