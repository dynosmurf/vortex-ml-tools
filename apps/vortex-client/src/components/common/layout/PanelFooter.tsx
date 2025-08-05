import React from 'react';

interface PanelFooterProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const PanelFooter: React.FC<PanelFooterProps> = ({
  children,
  className = '',
  padding = 'md',
}) => {
  const getPaddingClasses = () => {
    switch (padding) {
      case 'none': return '';
      case 'sm': return 'p-2';
      case 'md': return 'p-3';
      case 'lg': return 'p-4';
      default: return 'p-3';
    }
  };

  return (
    <div className={`border-t border-gray-200 bg-gray-50 flex-shrink-0 ${getPaddingClasses()} ${className}`}>
      {children}
    </div>
  );
};
