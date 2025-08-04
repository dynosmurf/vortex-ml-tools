import React from 'react';

interface PanelHeaderProps {
  children: React.ReactNode;
  className?: string;
}

export const PanelHeader: React.FC<PanelHeaderProps> = ({
  children,
  className = '',
}) => {
  return (
    <div className={`p-4 border-b border-gray-200 bg-gray-50 flex-shrink-0 ${className}`}>
      {children}
    </div>
  );
};
