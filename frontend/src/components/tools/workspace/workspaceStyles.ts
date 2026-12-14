/** Shared button classes for tool workspaces (kept outside the component file
 * so React Fast Refresh only sees component exports). */
export const workspaceButton = {
  primary:
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-indigo-400',
  secondary:
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-[#161922] px-4 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1d2130] focus-visible:outline-2 focus-visible:outline-indigo-400',
  ghost:
    'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-2 focus-visible:outline-indigo-400',
} as const;
