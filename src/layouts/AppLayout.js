import React from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from '../components/Navbar.js';
import { Footer } from '../components/Footer.js';
import { EmergencyCountdownModal } from '../components/EmergencyCountdownModal.js';

export function AppLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-navy-950 text-slate-100 app-layout-root selection:bg-cyan-glow selection:text-navy-950 transition-colors duration-200 relative">
      {/* Background ambient light effects */}
      <div className="fixed top-0 left-1/4 w-96 h-96 bg-electric-600/10 rounded-full blur-[128px] pointer-events-none -z-10 ambient-glow" />
      <div className="fixed bottom-10 right-1/4 w-96 h-96 bg-cyan-glow/5 rounded-full blur-[128px] pointer-events-none -z-10 ambient-glow" />

      {/* Navigation */}
      <Navbar />

      {/* Main Page Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 min-h-[calc(100vh-4rem)] pb-20 md:pb-12">
        <Outlet />
      </main>

      {/* Global High-Priority Emergency Countdown Modal */}
      <EmergencyCountdownModal />

      {/* Footer */}
      <Footer />
    </div>
  );
}
