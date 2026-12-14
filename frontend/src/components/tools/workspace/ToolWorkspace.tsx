import React from 'react';

/**
 * Shared workspace primitives used by tool panels. They keep width, spacing,
 * headers and action rows consistent across desktop, tablet and mobile without
 * forcing every runner to re-implement the same responsive classes.
 */

export type ToolWorkspaceSize = 'default' | 'wide';

const WIDTH: Record<ToolWorkspaceSize, string> = {
  default: 'max-w-4xl',
  wide: 'max-w-6xl',
};

interface ToolWorkspaceProps {
  size?: ToolWorkspaceSize;
  className?: string;
  children: React.ReactNode;
}

export const ToolWorkspace: React.FC<ToolWorkspaceProps> = ({
  size = 'default',
  className = '',
  children,
}) => (
  <div className={`w-full min-w-0 ${WIDTH[size]} mx-auto space-y-6 ${className}`}>{children}</div>
);

interface ToolPanelProps {
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

export const ToolPanel: React.FC<ToolPanelProps> = ({
  title,
  description,
  actions,
  className = '',
  bodyClassName = '',
  children,
}) => (
  <section
    className={`min-w-0 rounded-2xl border border-white/[0.08] bg-[#101218] p-4 sm:p-5 ${className}`}
  >
    {(title || description || actions) && (
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] pb-3">
        <div className="min-w-0">
          {title && <h3 className="text-sm font-semibold text-white">{title}</h3>}
          {description && <p className="mt-0.5 text-xs text-slate-400">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    )}
    <div className={`min-w-0 ${title || description || actions ? 'mt-4' : ''} ${bodyClassName}`}>
      {children}
    </div>
  </section>
);

interface OutputPanelProps {
  title: string;
  actions?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

export const OutputPanel: React.FC<OutputPanelProps> = ({
  title,
  actions,
  className = '',
  bodyClassName = '',
  children,
}) => (
  <div className={`min-w-0 space-y-2 ${className}`}>
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <span className="font-semibold text-white">{title}</span>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
    <div className={`min-w-0 ${bodyClassName}`}>{children}</div>
  </div>
);

interface ActionBarProps {
  className?: string;
  children: React.ReactNode;
}

export const ActionBar: React.FC<ActionBarProps> = ({ className = '', children }) => (
  <div className={`flex flex-wrap items-center gap-2 ${className}`}>{children}</div>
);

export interface WorkspaceTab<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
}

interface SegmentedTabsProps<T extends string> {
  tabs: WorkspaceTab<T>[];
  active: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  className?: string;
}

export function SegmentedTabs<T extends string>({
  tabs,
  active,
  onChange,
  ariaLabel,
  className = '',
}: SegmentedTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`flex w-full gap-1 overflow-x-auto rounded-xl border border-white/[0.06] bg-[#08090D] p-1 ${className}`}
    >
      {tabs.map((tab) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400 ${
              selected ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
