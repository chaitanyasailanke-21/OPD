/**
 * Tabs — ARIA-compliant tab panel.
 */

import React, { useId } from 'react';

interface Tab {
  id: string;
  label: string;
  badge?: string | number;
}

interface TabsProps {
  tabs: Tab[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({ tabs, activeTab, onChange, className = '' }) => {
  const uid = useId();

  return (
    <div
      role="tablist"
      aria-label="Tab navigation"
      className={[
        'flex gap-0.5 p-1 bg-surface-muted rounded-xl border border-border',
        className,
      ].join(' ')}
    >
      {tabs.map(tab => (
        <button
          key={tab.id}
          role="tab"
          id={`tab-${uid}-${tab.id}`}
          aria-selected={activeTab === tab.id}
          aria-controls={`panel-${uid}-${tab.id}`}
          onClick={() => onChange(tab.id)}
          className={[
            'flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg',
            'text-xs font-semibold transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
            activeTab === tab.id
              ? 'bg-surface text-text shadow-xs'
              : 'text-text-muted hover:text-text hover:bg-surface/60',
          ].join(' ')}
        >
          {tab.label}
          {tab.badge !== undefined && (
            <span
              className={[
                'px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none',
                activeTab === tab.id
                  ? 'bg-primary text-primary-contrast'
                  : 'bg-border text-text-muted',
              ].join(' ')}
            >
              {tab.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  );
};

interface TabPanelProps {
  tabId: string;
  activeTab: string;
  children: React.ReactNode;
  className?: string;
}

export const TabPanel: React.FC<TabPanelProps> = ({ tabId, activeTab, children, className = '' }) => {
  if (activeTab !== tabId) return null;
  return (
    <div role="tabpanel" className={className}>
      {children}
    </div>
  );
};
