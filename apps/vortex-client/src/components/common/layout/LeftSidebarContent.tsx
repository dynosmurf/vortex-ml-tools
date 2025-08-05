import React from 'react';

interface LeftSidebarContentProps {
  children: React.ReactNode;
  className?: string;
}

export const LeftSidebarContent: React.FC<LeftSidebarContentProps> = ({
  children,
  className = '',
}) => {
  return (
    <div className={`flex-1 overflow-y-auto p-4 ${className}`}>{children}</div>
  );
};
