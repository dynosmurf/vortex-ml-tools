import React from 'react';

interface LeftSidebarProps {
  children: React.ReactNode;
  className?: string;
  width?: 'sm' | 'md' | 'lg' | 'xl';
}

const widthClasses = {
  sm: 'w-64',
  md: 'w-80',
  lg: 'w-96',
  xl: 'w-[28rem]',
};

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  children,
  className = '',
  width = 'md',
}) => {
  return (
    <div
      className={`${widthClasses[width]} bg-white border-r border-gray-200 flex flex-col h-full ${className}`}
    >
      {children}
    </div>
  );
};
