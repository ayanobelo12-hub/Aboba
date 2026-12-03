import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return (
      <p className="text-xs text-[#6E8F6A]">
        Додаток уже встановлено на ваш пристрій.
      </p>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D99B43] px-4 py-2.5 text-sm font-semibold text-[#17120E] transition-transform active:scale-[0.98]"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>Встановити «Горище Крука»</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#ECDEC8]/15 bg-[#1B1613] px-4 py-2.5 text-sm font-medium text-[#EFE5D5] transition-colors hover:bg-[#2B241F]"
        >
          <Smartphone className="h-4 w-4 shrink-0 text-[#D99B43]" />
          <span>Додати на екран iPhone / iPad</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Встановлення на iOS"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#ECDEC8]/15 bg-[#221C18] p-6">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-serif-editorial text-2xl font-semibold text-[#EFE5D5]">
                  Додати на екран
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#A99B88] hover:bg-[#2B241F]"
                  aria-label="Закрити"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[#DFD2BC]">
                <li>
                  Натисніть кнопку <strong className="text-[#EFE5D5]">«Поділитися»</strong> на нижній панелі Safari.
                </li>
                <li>
                  Прогорніть униз і оберіть <strong className="text-[#EFE5D5]">«На початковий екран»</strong>.
                </li>
                <li>
                  Натисніть <strong className="text-[#EFE5D5]">«Додати»</strong> — гра відкриватиметься як затишний окремий додаток.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-[#2B241F] px-4 py-2.5 text-sm font-medium text-[#EFE5D5]"
              >
                Зрозуміло
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <p className="text-xs leading-relaxed text-[#A99B88]">
      Щоб встановити гру на головний екран, скористайтеся пунктом «Встановити додаток» або «Додати на початковий екран» у меню браузера.
    </p>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-xl border border-[#D99B43]/35 bg-[#221C18]/95 px-3.5 py-2 text-xs text-[#EFE5D5] shadow-lg backdrop-blur-sm lg:bottom-4">
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#D99B43]" />
      <span>Офлайн-режим — усі дані збережено локально</span>
    </div>
  );
};
