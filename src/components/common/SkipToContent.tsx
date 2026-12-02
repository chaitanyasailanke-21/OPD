import React from 'react';
export function SkipToContent() {
  return (
    <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#0B5FA5] focus:text-white focus:rounded-lg focus:ring-2 focus:ring-[#0B5FA5] focus:ring-offset-2 text-sm font-medium">
      Skip to main content
    </a>
  );
}
