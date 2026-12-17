import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'inline' | 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'inline' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'compact'
            ? 'inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        {isInstallable ? (
          <Download className="h-3.5 w-3.5 text-zinc-900" />
        ) : (
          <Smartphone className="h-3.5 w-3.5 text-zinc-900" />
        )}
        <span>{isInstallable ? 'Install Android App' : 'Android App'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="android-install-title"
          className="print-hidden fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="w-full max-w-lg rounded-t-3xl border border-zinc-200 bg-white p-6 shadow-xl sm:rounded-2xl">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-zinc-300 sm:hidden" />

            <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
              <div className="flex items-center gap-2.5">
                <Smartphone className="h-5 w-5 text-zinc-900" />
                <h2 id="android-install-title" className="font-display text-lg font-bold text-zinc-950">
                  Install &amp; Build Android App
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close Android app guide"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-5 text-sm text-zinc-700">
              {isIOS ? (
                <div className="rounded-xl border border-zinc-200 bg-[#F8F7F4] p-4">
                  <div className="text-xs font-bold uppercase tracking-wide text-zinc-900">
                    Install on iPhone / iPad (Safari)
                  </div>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-zinc-600">
                    <li>Tap the Share button in the Safari toolbar.</li>
                    <li>
                      Scroll down and tap <strong>Add to Home Screen</strong>.
                    </li>
                    <li>Launch &ldquo;Pertunjukkan&rdquo; from your home screen in standalone mode.</li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-xl border border-zinc-200 bg-[#F8F7F4] p-4">
                  <div className="text-xs font-bold uppercase tracking-wide text-zinc-900">
                    Option 1 — Instant Install on Android (PWA)
                  </div>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-zinc-600">
                    <li>Open this app URL directly in Chrome for Android (outside embedded preview frames).</li>
                    <li>
                      Tap the <strong>Install App</strong> banner or Chrome menu (⋮) →{' '}
                      <strong>Add to Home screen / Install app</strong>.
                    </li>
                    <li>
                      Runs full-screen without browser bars and keeps your E-Tickets available offline.
                    </li>
                  </ol>
                </div>
              )}

              <div className="rounded-xl border border-zinc-200 bg-white p-4">
                <div className="text-xs font-bold uppercase tracking-wide text-zinc-900">
                  Option 2 — Native Android APK (Kotlin + Jetpack Compose)
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                  A complete native Android project is included in the{' '}
                  <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-900">
                    android-app/
                  </code>{' '}
                  folder (Jetpack Compose UI, atomic seat reservation client, 10-minute timer, input
                  sanitization, and alphanumeric E-Ticket screen). Open{' '}
                  <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-900">
                    android-app/
                  </code>{' '}
                  in Android Studio to compile an APK or App Bundle.
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] w-full rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors cursor-pointer sm:w-auto"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
