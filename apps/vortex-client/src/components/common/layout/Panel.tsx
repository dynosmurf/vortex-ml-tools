import React from 'react';

interface PanelProps {
  children: React.ReactNode;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  direction?: 'vertical' | 'horizontal';
}

export const Panel: React.FC<PanelProps> = ({
  children,
  className = '',
  size = 'md',
  direction = 'vertical',
}) => {
  const getSizeClasses = () => {
    if (direction === 'vertical') {
      switch (size) {
        case 'sm': return 'w-1/4';
        case 'md': return 'w-1/3';
        case 'lg': return 'w-1/2';
        case 'xl': return 'w-2/3';
        case 'full': return 'w-full';
        default: return 'w-1/3';
      }
    } else {
      switch (size) {
        case 'sm': return 'h-1/4';
        case 'md': return 'h-1/3';
        case 'lg': return 'h-1/2';
        case 'xl': return 'h-2/3';
        case 'full': return 'h-full';
        default: return 'h-1/3';
      }
    }
  };

  const borderClasses = direction === 'vertical' 
    ? 'border-r border-gray-200' 
    : 'border-b border-gray-200';

  return (
    <div className={`${getSizeClasses()} ${borderClasses} flex flex-col ${className}`}>
      {children}
    </div>
  );
};
