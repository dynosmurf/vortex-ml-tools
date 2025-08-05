import React from 'react';

interface LeftSidebarHeaderProps {
  children: React.ReactNode;
  className?: string;
}

export const LeftSidebarHeader: React.FC<LeftSidebarHeaderProps> = ({
  children,
  className = '',
}) => {
  return (
    <div
      className={`sticky top-0 bg-white border-b border-gray-200 p-4 z-10 ${className}`}
    >
      {children}
    </div>
  );
};
