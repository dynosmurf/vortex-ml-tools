import React from 'react';

interface MainContainerProps {
  children: React.ReactNode;
  className?: string;
}

export const MainContainer: React.FC<MainContainerProps> = ({
  children,
  className = '',
}) => {
  return <div className={`h-full flex flex-col ${className}`}><div className="flex h-full">{children}</div></div>;
};
