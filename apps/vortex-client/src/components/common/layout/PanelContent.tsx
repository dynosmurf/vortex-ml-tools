import React from 'react';

interface PanelContentProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  scrollable?: boolean;
}

export const PanelContent: React.FC<PanelContentProps> = ({
  children,
  className = '',
  padding = 'md',
  scrollable = true,
}) => {
  const getPaddingClasses = () => {
    switch (padding) {
      case 'none': return '';
      case 'sm': return 'p-2';
      case 'md': return 'p-4';
      case 'lg': return 'p-6';
      default: return 'p-4';
    }
  };

  const scrollClasses = scrollable ? 'overflow-auto' : 'overflow-hidden';

  return (
    <div className={`flex-1 ${getPaddingClasses()} ${scrollClasses} ${className}`}>
      {children}
    </div>
  );
};
