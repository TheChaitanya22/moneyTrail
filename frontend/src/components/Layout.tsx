import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';

export const Layout: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col md:flex-row" style={{ backgroundColor: 'var(--mt-bg)', color: 'var(--mt-text)' }}>
      <Sidebar />
      <main className="flex-1 min-w-0 px-4 sm:px-8 py-6 pb-24 md:pb-10 max-w-6xl w-full mx-auto">
        <Outlet />
      </main>
    </div>
  );
};
