import React from 'react';

interface MainContentProps {
  children: React.ReactNode;
  className?: string;
}

export const MainContent: React.FC<MainContentProps> = ({
  children,
  className = '',
}) => {
  return (
    <div className={`flex-1 bg-gray-50 overflow-hidden ${className}`}>
      {children}
    </div>
  );
};
