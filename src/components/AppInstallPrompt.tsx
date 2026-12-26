import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Share2, PlusSquare, X, MoreVertical } from 'lucide-react';
import { usePWAInstall, logAppInstallEvent } from '../hooks/usePWAInstall';
import { useStore } from '../store';

const PROMPT_DONE_KEY = 'ms_app_prompt_done_v1';
const PROMPT_DONE_EVENT = 'ms-pwa-prompt-done';
const AUTO_DISMISS_MS = 20_000;
const SWIPE_DISMISS_PX = 75;

function isPromptPermanentlyDone(): boolean {
  try {
    return localStorage.getItem(PROMPT_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

function markPromptPermanentlyDone(): void {
  try {
    localStorage.setItem(PROMPT_DONE_KEY, '1');
  } catch {
    // Ignore storage errors
  }
  try {
    window.dispatchEvent(new Event(PROMPT_DONE_EVENT));
  } catch {
    // Ignore event errors
  }
}

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const user = useStore((s) => s.user);
  const isAuthenticated = useStore((s) => s.isAuthenticated);
  const [showGuide, setShowGuide] = useState(false);
  const [hiddenAfterNotification, setHiddenAfterNotification] = useState<boolean>(() =>
    typeof window !== 'undefined' ? isPromptPermanentlyDone() : false
  );

  useEffect(() => {
    const handleDone = () => setHiddenAfterNotification(true);
    window.addEventListener(PROMPT_DONE_EVENT, handleDone);
    return () => window.removeEventListener(PROMPT_DONE_EVENT, handleDone);
  }, []);

  if (isInstalled || hiddenAfterNotification) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install(isAuthenticated ? user.id : null);
      markPromptPermanentlyDone();
      return;
    }
    setShowGuide(true);
    void logAppInstallEvent(isIOS ? 'ios_guide_opened' : 'browser_guide_opened', isAuthenticated ? user.id : null);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#F47B20]/40 bg-[#FFF7ED] text-[#142B4A] hover:bg-[#FFEDD5] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Download Mega Store App"
      >
        <Download className="w-3.5 h-3.5 text-[#F47B20]" />
        <span className="hidden lg:inline">Get App</span>
      </button>

      {showGuide && (
        <InstallInstructionsModal
          isIOS={isIOS}
          isAndroid={isAndroid}
          onClose={() => {
            setShowGuide(false);
            markPromptPermanentlyDone();
          }}
        />
      )}
    </>
  );
};

interface InstallInstructionsModalProps {
  isIOS: boolean;
  isAndroid: boolean;
  onClose: () => void;
}

const InstallInstructionsModal: React.FC<InstallInstructionsModalProps> = ({ isIOS, isAndroid, onClose }) => {
  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#142B4A] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/pwa-192x192.png"
              alt="Mega Store"
              className="w-9 h-9 rounded-xl bg-white p-0.5 object-contain shrink-0"
            />
            <div>
              <h3 className="text-sm font-extrabold leading-tight">
                {isIOS ? 'Install on iPhone / iPad' : isAndroid ? 'Install on Android' : 'Install Mega Store App'}
              </h3>
              <p className="text-[11px] text-slate-300">Fast home-screen access</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 text-xs text-slate-700">
          {isIOS ? (
            <>
              <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="w-7 h-7 rounded-lg bg-[#142B4A] text-white flex items-center justify-center shrink-0">
                  <Share2 className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="font-bold text-[#142B4A]">1. Tap the Share button</p>
                  <p className="text-slate-500 mt-0.5">Find the Share icon in the Safari toolbar.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="w-7 h-7 rounded-lg bg-[#F47B20] text-white flex items-center justify-center shrink-0">
                  <PlusSquare className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="font-bold text-[#142B4A]">2. Tap &ldquo;Add to Home Screen&rdquo;</p>
                  <p className="text-slate-500 mt-0.5">Scroll down in the share menu, then tap <strong>Add</strong>.</p>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="w-7 h-7 rounded-lg bg-[#142B4A] text-white flex items-center justify-center shrink-0">
                  <MoreVertical className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="font-bold text-[#142B4A]">1. Open browser menu</p>
                  <p className="text-slate-500 mt-0.5">Tap the three-dot menu (⋮) in your browser bar.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="w-7 h-7 rounded-lg bg-[#F47B20] text-white flex items-center justify-center shrink-0">
                  <Download className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="font-bold text-[#142B4A]">2. Tap &ldquo;Install app&rdquo; or &ldquo;Add to Home screen&rdquo;</p>
                  <p className="text-slate-500 mt-0.5">Mega Store will appear on your phone just like an app.</p>
                </div>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-[#142B4A] hover:bg-[#1E3B63] text-white font-bold text-xs transition-colors cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};

export const AppInstallPrompt: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, settings, install } = usePWAInstall();
  const user = useStore((s) => s.user);
  const isAuthenticated = useStore((s) => s.isAuthenticated);

  const [visible, setVisible] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [progressPercent, setProgressPercent] = useState(100);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const remainingMsRef = useRef(AUTO_DISMISS_MS);
  const lastTickRef = useRef<number>(Date.now());
  const userIdRef = useRef<string | null>(null);

  useEffect(() => {
    userIdRef.current = isAuthenticated ? user.id : null;
  }, [isAuthenticated, user.id]);

  const dismiss = useCallback((action: 'continue_website' | 'dismissed') => {
    setVisible(false);
    setDragOffsetX(0);
    setDragOffsetY(0);
    setIsDragging(false);
    markPromptPermanentlyDone();
    void logAppInstallEvent(action, userIdRef.current);
  }, []);

  // Show notification once for new visitors (never again after dismissed, swiped, timed out, or downloaded)
  useEffect(() => {
    if (isInstalled || !settings.is_enabled || isPromptPermanentlyDone()) return;

    const timer = window.setTimeout(() => {
      if (isPromptPermanentlyDone()) return;
      remainingMsRef.current = AUTO_DISMISS_MS;
      lastTickRef.current = Date.now();
      setProgressPercent(100);
      setVisible(true);
      void logAppInstallEvent('shown', userIdRef.current);
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [isInstalled, settings.is_enabled]);

  // 20-second auto-dismiss countdown (pauses while hovering or swiping)
  useEffect(() => {
    if (!visible) return;
    lastTickRef.current = Date.now();

    const interval = window.setInterval(() => {
      const now = Date.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;

      if (isPaused || isDragging) return;

      remainingMsRef.current = Math.max(0, remainingMsRef.current - delta);
      setProgressPercent((remainingMsRef.current / AUTO_DISMISS_MS) * 100);

      if (remainingMsRef.current <= 0) {
        window.clearInterval(interval);
        dismiss('dismissed');
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [visible, isPaused, isDragging, dismiss]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    dragStartRef.current = { x: touch.clientX, y: touch.clientY };
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - dragStartRef.current.x;
    const dy = touch.clientY - dragStartRef.current.y;
    setDragOffsetX(dx);
    setDragOffsetY(dy < 0 ? dy : 0);
  };

  const handleTouchEnd = () => {
    if (!dragStartRef.current) return;
    const shouldDismiss = Math.abs(dragOffsetX) >= SWIPE_DISMISS_PX || dragOffsetY <= -45;
    dragStartRef.current = null;
    setIsDragging(false);

    if (shouldDismiss) {
      dismiss('dismissed');
    } else {
      setDragOffsetX(0);
      setDragOffsetY(0);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if ((e.target as HTMLElement).closest('button')) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setDragOffsetX(dx);
    setDragOffsetY(dy < 0 ? dy : 0);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || !dragStartRef.current) return;
    const shouldDismiss = Math.abs(dragOffsetX) >= SWIPE_DISMISS_PX || dragOffsetY <= -45;
    dragStartRef.current = null;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if not captured
    }

    if (shouldDismiss) {
      dismiss('dismissed');
    } else {
      setDragOffsetX(0);
      setDragOffsetY(0);
    }
  };

  const handleDownloadApp = async () => {
    if (isInstallable) {
      const accepted = await install(userIdRef.current);
      setVisible(false);
      markPromptPermanentlyDone();
      if (!accepted) {
        void logAppInstallEvent('dismissed', userIdRef.current);
      }
      return;
    }

    setVisible(false);
    markPromptPermanentlyDone();
    setShowGuide(true);
    void logAppInstallEvent(isIOS ? 'ios_guide_opened' : 'browser_guide_opened', userIdRef.current);
  };

  if (isInstalled) return null;

  const swipeFade = Math.max(0.25, 1 - Math.abs(dragOffsetX) / 220 - Math.abs(dragOffsetY) / 140);

  return (
    <>
      {visible && (
        <div
          role="status"
          aria-live="polite"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            transform: `translate3d(${dragOffsetX}px, ${dragOffsetY}px, 0)`,
            opacity: swipeFade,
            transition: isDragging ? 'none' : 'transform 220ms ease-out, opacity 220ms ease-out',
            touchAction: 'pan-y',
          }}
          className="fixed top-3 left-3 right-3 sm:left-auto sm:right-4 sm:w-[372px] z-[80] bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden select-none cursor-grab active:cursor-grabbing"
        >
          <div className="p-3 flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="Mega Store"
              className="w-10 h-10 rounded-xl border border-slate-100 bg-white p-0.5 object-contain shrink-0"
              draggable={false}
            />

            <div className="flex-1 min-w-0">
              <p className="text-xs font-extrabold text-[#142B4A] truncate">
                {settings.headline}
              </p>
              <p className="text-[11px] text-slate-500 leading-snug line-clamp-2">
                {settings.subheadline}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleDownloadApp}
                className="px-3 py-1.5 rounded-lg bg-[#F47B20] hover:bg-[#DC6A14] text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>{settings.app_button_label}</span>
              </button>

              <button
                type="button"
                onClick={() => dismiss('continue_website')}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Continue on website"
                title="Continue on website"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 20-second auto-dismiss progress bar */}
          <div className="h-[3px] w-full bg-slate-100">
            <div
              className="h-full bg-[#F47B20] transition-[width] duration-100 ease-linear"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {showGuide && (
        <InstallInstructionsModal
          isIOS={isIOS}
          isAndroid={isAndroid}
          onClose={() => {
            setShowGuide(false);
            markPromptPermanentlyDone();
          }}
        />
      )}
    </>
  );
};
