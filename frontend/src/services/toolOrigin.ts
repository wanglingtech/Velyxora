import { CATEGORIES_CONFIG, TOOLKIT_GROUPS, getToolkitGroup } from '../registry/tools';
import type { ToolDefinition } from '../types';
import { pathForView } from './appRouting';

/**
 * Where the user was when they opened a tool. It is persisted in
 * `history.state` so the Back button and browser back/forward can restore the
 * same destination after a reload or a history navigation.
 */
export type ToolOriginKind =
  | 'home'
  | 'category'
  | 'favorites'
  | 'history'
  | 'search'
  | 'view'
  | 'direct';

export interface ToolOrigin {
  kind: ToolOriginKind;
  view: string;
  categoryId?: string;
}

export interface ToolBackTarget {
  view: string;
  param?: string;
  path: string;
  label: string;
}

const ORIGIN_KINDS: ToolOriginKind[] = [
  'home',
  'category',
  'favorites',
  'history',
  'search',
  'view',
  'direct',
];

const TOOLKIT_CATEGORY_IDS = new Set(TOOLKIT_GROUPS.map((group) => group.id));

export function isKnownCategory(categoryId: string): boolean {
  return (
    categoryId === 'all' ||
    TOOLKIT_CATEGORY_IDS.has(categoryId) ||
    CATEGORIES_CONFIG.some((category) => category.id === categoryId)
  );
}

export function categoryLabel(categoryId: string): string {
  if (categoryId === 'all') return 'Todas las herramientas';
  return (
    getToolkitGroup(categoryId)?.name ||
    CATEGORIES_CONFIG.find((category) => category.id === categoryId)?.name ||
    'la categoría'
  );
}

/**
 * In-app destination captured right before opening a tool. Any non-list view
 * (support, settings, an external sub-view…) is kept so Back still returns to
 * the place the tool was opened from, but unknown values degrade to Home.
 */
export function createToolOrigin(
  view: string,
  categoryId?: string,
  kind?: ToolOriginKind,
): ToolOrigin {
  if (view === 'category') {
    return { kind: kind ?? 'category', view, categoryId: categoryId || 'all' };
  }
  if (view === 'home') return { kind: kind ?? 'home', view };
  if (view === 'favorites') return { kind: kind ?? 'favorites', view };
  if (view === 'history') return { kind: kind ?? 'history', view };
  return { kind: kind ?? 'view', view };
}

/** The command palette is an overlay, so its origin is the page underneath. */
export function searchToolOrigin(view: string, categoryId?: string): ToolOrigin {
  return createToolOrigin(view, categoryId, 'search');
}

/**
 * Best product-facing category for a tool opened from a direct link. Explicit
 * group membership wins over the internal category so converter tools that
 * belong to Dev Tools by category still return to the Converters list.
 */
export function categoryIdForTool(tool: ToolDefinition): string {
  const explicitGroup = TOOLKIT_GROUPS.find((group) => group.toolIds?.includes(tool.id));
  if (explicitGroup) return explicitGroup.id;

  const byCategory = TOOLKIT_GROUPS.find(
    (group) => group.categories.includes(tool.category) && !group.excludeToolIds?.includes(tool.id),
  );
  return byCategory?.id ?? 'all';
}

export function directToolOrigin(tool: ToolDefinition): ToolOrigin {
  return { kind: 'direct', view: 'category', categoryId: categoryIdForTool(tool) };
}

/** Safely reads a value that may come from `history.state` or old storage. */
export function normalizeToolOrigin(value: unknown): ToolOrigin | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<ToolOrigin>;
  if (typeof candidate.view !== 'string' || candidate.view.length === 0) return null;
  const kind =
    typeof candidate.kind === 'string' && ORIGIN_KINDS.includes(candidate.kind as ToolOriginKind)
      ? (candidate.kind as ToolOriginKind)
      : 'view';
  return {
    kind,
    view: candidate.view,
    categoryId: typeof candidate.categoryId === 'string' ? candidate.categoryId : undefined,
  };
}

export function resolveToolBackTarget(origin: ToolOrigin | null | undefined): ToolBackTarget {
  const current = normalizeToolOrigin(origin) ?? { kind: 'home', view: 'home' };

  if (current.view === 'category') {
    const categoryId =
      current.categoryId && isKnownCategory(current.categoryId) ? current.categoryId : 'all';
    return {
      view: 'category',
      param: categoryId,
      path: pathForView('category', categoryId),
      label: `Volver a ${categoryLabel(categoryId)}`,
    };
  }

  if (current.view === 'favorites') {
    return { view: 'favorites', path: '/favorites', label: 'Volver a Favoritos' };
  }

  if (current.view === 'history') {
    return { view: 'history', path: '/history', label: 'Volver al historial' };
  }

  if (current.view === 'home' || current.kind === 'home') {
    return { view: 'home', path: pathForView('home'), label: 'Volver al inicio' };
  }

  const path = pathForView(current.view);
  if (path !== '/') {
    return { view: current.view, path, label: 'Volver' };
  }

  return { view: 'home', path: pathForView('home'), label: 'Volver al inicio' };
}
