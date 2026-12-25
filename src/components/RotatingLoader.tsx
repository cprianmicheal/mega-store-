import React, { useEffect, useState } from 'react';
import { useStore } from '../store';

export const RotatingLoader: React.FC = () => {
  const { experienceSettings } = useStore();
  const cfg = experienceSettings.loadingScreen;

  const [visible, setVisible] = useState<boolean>(() => {
    if (!cfg?.enabled) return false;
    try {
      if (cfg.showOncePerSession && sessionStorage.getItem('ms_splash_shown') === '1') {
        return false;
      }
    } catch {
      // Ignore storage restrictions
    }
    return true;
  });
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    if (!visible) return;
    try {
      if (cfg.showOncePerSession) {
        sessionStorage.setItem('ms_splash_shown', '1');
      }
    } catch {
      // Ignore
    }

    const minMs = Math.max(400, Math.min(2500, cfg.minDurationMs || 850));
    const maxMs = Math.max(minMs, Math.min(4000, cfg.maxDurationMs || 2200));

    let closed = false;
    const closeNow = () => {
      if (closed) return;
      closed = true;
      setFadingOut(true);
      setTimeout(() => setVisible(false), 380);
    };

    const minTimer = setTimeout(() => {
      if (document.readyState === 'complete') {
        closeNow();
      }
    }, minMs);

    const onLoad = () => {
      setTimeout(closeNow, 250);
    };
    if (document.readyState === 'complete') {
      setTimeout(closeNow, minMs);
    } else {
      window.addEventListener('load', onLoad, { once: true });
    }

    const maxTimer = setTimeout(closeNow, maxMs);

    return () => {
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
      window.removeEventListener('load', onLoad);
    };
  }, [visible, cfg.minDurationMs, cfg.maxDurationMs, cfg.showOncePerSession]);

  if (!visible || !cfg?.enabled) return null;

  const speedSec = Math.max(1.5, Math.min(10, Number(cfg.rotationSpeedSec) || 3.5));

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{ backgroundColor: cfg.backgroundColor || '#142B4A' }}
    >
      <div className="relative flex items-center justify-center w-32 h-32 sm:w-36 sm:h-36 mb-6">
        {/* Outer rotating brand accent ring */}
        <div
          className="absolute inset-0 rounded-full border-4 border-white/15"
          style={{
            borderTopColor: cfg.ringColor || '#F47B20',
            borderRightColor: cfg.ringColor || '#F47B20',
            animation: `ms-spin-slow ${Math.max(1.2, speedSec * 0.65)}s linear infinite`,
          }}
        />
        {/* Inner glowing halo */}
        <div
          className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white p-3 flex items-center justify-center shadow-2xl border border-white/40"
          style={{
            animation: `ms-spin-slow ${speedSec}s linear infinite`,
          }}
        >
          <img
            src={cfg.logoUrl || 'https://i.ibb.co/zVdrDn6n/Mega-Store-Shopping-Logo.png'}
            alt="Mega Store"
            className="w-full h-full object-contain rounded-full"
          />
        </div>
      </div>

      <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight text-center">
        {cfg.message || 'Welcome to Mega Store'}
      </h1>
      {cfg.subMessage && (
        <p className="mt-2 text-xs sm:text-sm text-slate-300 text-center max-w-sm leading-relaxed">
          {cfg.subMessage}
        </p>
      )}
    </div>
  );
};
