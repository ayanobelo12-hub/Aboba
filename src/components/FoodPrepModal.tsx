import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { DRINK_MAP, FOOD_MAP } from '../data/gameCatalog';
import { DrinkId, FoodId, FoodPrepType } from '../types/game';
import {
  playHeartPurr,
  playSliceSound,
  playSoftTap,
  playTeaSteepDone,
  playWalnutCrack,
} from '../utils/sound';

export interface PrepTarget {
  kind: 'food' | 'drink';
  id: FoodId | DrinkId;
  prepType: FoodPrepType;
}

interface FoodPrepModalProps {
  target: PrepTarget;
  onClose: () => void;
  onComplete: (target: PrepTarget) => void;
}

export const FoodPrepModal: React.FC<FoodPrepModalProps> = ({
  target,
  onClose,
  onComplete,
}) => {
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [steepPct, setSteepPct] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [honeyPct, setHoneyPct] = useState(0);

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const doneRef = useRef(false);

  const foodItem = target.kind === 'food' ? FOOD_MAP[target.id as FoodId] : null;
  const drinkItem = target.kind === 'drink' ? DRINK_MAP[target.id as DrinkId] : null;
  const title = foodItem?.name ?? drinkItem?.name ?? 'Приготування';

  const finishPrep = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setDone(true);
    window.setTimeout(() => {
      onComplete(target);
    }, 460);
  };

  // Smooth 2-second hold-to-brew animation for herbal infusions
  useEffect(() => {
    if (target.prepType !== 'brew_tea' || !isHolding || done) return;
    holdStartRef.current = performance.now() - (steepPct / 100) * 2000;

    const tick = (now: number) => {
      if (doneRef.current) return;
      const elapsed = now - (holdStartRef.current ?? now);
      const pct = Math.min(100, (elapsed / 2000) * 100);
      setSteepPct(pct);
      if (pct >= 100) {
        setIsHolding(false);
        playTeaSteepDone();
        finishPrep();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isHolding, target.prepType, done]);

  // === INTERACTION HANDLERS ===

  // 1 & 3. Tap-based (Walnut 3 taps, Quail Egg 3 light taps)
  const handleTapStep = () => {
    if (done) return;
    const next = step + 1;
    if (target.prepType === 'crack_walnut') {
      playWalnutCrack(next >= 3);
    } else {
      playSoftTap();
      if (next >= 3) playWalnutCrack(true);
    }
    setStep(next);
    if (next >= 3) finishPrep();
  };

  // 2. Swipe-to-slice (Cheese & Apple Slice: 2 gentle swipes)
  const handleSlicePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (done) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleSlicePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (done || !swipeStartRef.current) return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= 44) {
      swipeStartRef.current = null;
      playSliceSound();
      const next = step + 1;
      setStep(next);
      if (next >= 2) finishPrep();
    }
  };

  const handleSlicePointerUp = () => {
    swipeStartRef.current = null;
  };

  // 5. Surprise #1: Pull/swipe acorn cap UPWARD (2 gentle pulls or 1 clean upward drag)
  const handleAcornPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (done) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleAcornPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (done || !swipeStartRef.current) return;
    const dy = swipeStartRef.current.y - e.clientY; // positive when dragging UP
    if (dy >= 34) {
      swipeStartRef.current = null;
      playWalnutCrack(step >= 1);
      const next = step + 1;
      setStep(next);
      if (next >= 2) finishPrep();
    }
  };

  // 6. Surprise #2: Drizzle warm golden honey across the rusk by dragging smoothly across
  const handleHoneyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (done) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
    playSoftTap();
  };

  const handleHoneyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (done || !swipeStartRef.current) return;
    const dx = Math.abs(e.clientX - swipeStartRef.current.x);
    const dy = Math.abs(e.clientY - swipeStartRef.current.y);
    const delta = Math.hypot(dx, dy);
    if (delta >= 6) {
      swipeStartRef.current = { x: e.clientX, y: e.clientY };
      setHoneyPct((prev) => {
        const next = Math.min(100, prev + delta * 0.65);
        if (next >= 100 && !doneRef.current) {
          playHeartPurr();
          finishPrep();
        }
        return next;
      });
    }
  };

  const renderSubtitle = () => {
    if (done) return 'Готово! Смаколик уже на тарілочці для крука.';
    switch (target.prepType) {
      case 'crack_walnut':
        return `Постукайте по шкаралупі (${step} / 3), щоб дістати золотисте ядро.`;
      case 'peel_egg':
        return `Торкніться яйця (${step} / 3), щоб обережно зняти плямисту шкаралупу.`;
      case 'slice':
        return `Проведіть пальцем по продукту (${step} / 2), щоб нарізати на зручні шматочки.`;
      case 'brew_tea':
        return isHolding
          ? 'Настій набирає кольору й аромату…'
          : 'Затисніть і потримайте чашку 2 секунди, щоб заварити теплий настій.';
      case 'pop_acorn':
        return `Потягніть шапочку жолудя вгору (${step} / 2), щоб зняти її.`;
      case 'drizzle_honey':
        return 'Повільно проведіть пальцем по сухарику, щоб полити його теплим медом.';
    }
  };

  const steepColor = drinkItem?.steepColor ?? '#E0B24C';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-sm rounded-2xl border border-[#ECDEC8]/15 bg-[#221C18] p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-serif-editorial text-2xl font-semibold text-[#EFE5D5]">
              {title}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-[#A99B88]">{renderSubtitle()}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#A99B88] transition-colors hover:bg-[#2B241F] hover:text-[#EFE5D5]"
            aria-label="Закрити"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="my-6 flex flex-col items-center">
          {/* === 1. WALNUT CRACK (3 TAPS) === */}
          {target.prepType === 'crack_walnut' && (
            <button
              type="button"
              disabled={done}
              onClick={handleTapStep}
              className="flex h-36 w-36 items-center justify-center rounded-2xl border border-[#ECDEC8]/12 bg-[#1B1613] transition-transform duration-150 active:scale-95"
              aria-label="Постукати по горіху"
            >
              <svg
                viewBox="0 0 16 16"
                shapeRendering="crispEdges"
                className={`h-24 w-24 transition-transform ${
                  step === 1 ? '-rotate-3' : step === 2 ? 'rotate-3' : ''
                }`}
              >
                {step < 3 ? (
                  <>
                    <rect x="5" y="2" width="6" height="1" fill="#593B24" />
                    <rect x="3" y="3" width="10" height="2" fill="#8C5E3A" />
                    <rect x="2" y="5" width="12" height="6" fill="#7A4F30" />
                    <rect x="3" y="11" width="10" height="2" fill="#633E24" />
                    <rect x="5" y="13" width="6" height="1" fill="#4A2D19" />
                    <rect x="4" y="4" width="3" height="3" fill="#AB784E" />
                    <rect x="7" y="3" width="1" height="10" fill="#4A2D19" />
                    {step >= 1 && (
                      <>
                        <rect x="8" y="5" width="2" height="1" fill="#1F1610" />
                        <rect x="9" y="6" width="2" height="1" fill="#1F1610" />
                      </>
                    )}
                    {step >= 2 && (
                      <>
                        <rect x="5" y="8" width="3" height="1" fill="#1F1610" />
                        <rect x="7" y="9" width="3" height="1" fill="#1F1610" />
                        <rect x="9" y="10" width="2" height="2" fill="#1F1610" />
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <rect x="1" y="6" width="4" height="6" fill="#6E4528" />
                    <rect x="11" y="6" width="4" height="6" fill="#6E4528" />
                    <rect x="5" y="4" width="6" height="8" fill="#E3B35A" />
                    <rect x="6" y="5" width="4" height="5" fill="#F5D68E" />
                    <rect x="7" y="6" width="2" height="4" fill="#C98F3A" />
                  </>
                )}
              </svg>
            </button>
          )}

          {/* === 2. SLICE CHEESE OR APPLE (2 SWIPES) === */}
          {target.prepType === 'slice' && (
            <div className="flex flex-col items-center gap-3">
              <div
                onPointerDown={handleSlicePointerDown}
                onPointerMove={handleSlicePointerMove}
                onPointerUp={handleSlicePointerUp}
                onPointerCancel={handleSlicePointerUp}
                className="relative flex h-36 w-48 cursor-grab items-center justify-center rounded-2xl border border-[#ECDEC8]/12 bg-[#1B1613] touch-none select-none active:cursor-grabbing"
              >
                <svg viewBox="0 0 20 16" shapeRendering="crispEdges" className="h-24 w-32">
                  {target.id === 'cheese' ? (
                    <>
                      {/* Left chunk */}
                      <g transform={step >= 1 ? 'translate(-1.5, 0)' : ''}>
                        <rect x="3" y="6" width="4" height="6" fill="#E8B648" />
                        <rect x="4" y="5" width="3" height="1" fill="#FCE088" />
                        <rect x="4" y="8" width="1" height="1" fill="#A86F1E" />
                      </g>
                      {/* Middle chunk */}
                      <rect x="8" y="4" width="4" height="8" fill="#E8B648" />
                      <rect x="8" y="3" width="4" height="1" fill="#FCE088" />
                      <rect x="9" y="9" width="2" height="1" fill="#A86F1E" />
                      {/* Right chunk */}
                      <g transform={step >= 2 ? 'translate(1.8, 0)' : ''}>
                        <rect x="13" y="3" width="4" height="9" fill="#D9A336" />
                        <rect x="13" y="2" width="3" height="1" fill="#FCE088" />
                        <rect x="14" y="6" width="1" height="2" fill="#A86F1E" />
                      </g>
                    </>
                  ) : (
                    <>
                      {/* Apple slice splitting into 3 bite pieces */}
                      <g transform={step >= 1 ? 'translate(-1.5, 0.5)' : ''}>
                        <rect x="3" y="6" width="4" height="5" fill="#F2E5C4" />
                        <rect x="3" y="11" width="4" height="2" fill="#B53842" />
                      </g>
                      <rect x="8" y="5" width="4" height="6" fill="#F2E5C4" />
                      <rect x="9" y="7" width="1" height="2" fill="#4A2B18" />
                      <rect x="8" y="11" width="4" height="2" fill="#C94650" />
                      <g transform={step >= 2 ? 'translate(1.6, 0.5)' : ''}>
                        <rect x="13" y="6" width="4" height="5" fill="#F2E5C4" />
                        <rect x="13" y="11" width="4" height="2" fill="#B53842" />
                      </g>
                    </>
                  )}
                </svg>
                {!done && (
                  <span className="pointer-events-none absolute bottom-2 text-[11px] text-[#A99B88]">
                    ↔ Проведіть пальцем
                  </span>
                )}
              </div>
              {!done && (
                <button
                  type="button"
                  onClick={() => {
                    playSliceSound();
                    const next = step + 1;
                    setStep(next);
                    if (next >= 2) finishPrep();
                  }}
                  className="min-h-[38px] rounded-xl border border-[#ECDEC8]/12 bg-[#1B1613] px-3.5 py-1.5 text-xs text-[#DFD2BC] hover:bg-[#2B241F]"
                >
                  Нарізати ({step}/2)
                </button>
              )}
            </div>
          )}

          {/* === 3. PEEL QUAIL EGG (3 LIGHT TAPS) === */}
          {target.prepType === 'peel_egg' && (
            <button
              type="button"
              disabled={done}
              onClick={handleTapStep}
              className="flex h-36 w-36 items-center justify-center rounded-2xl border border-[#ECDEC8]/12 bg-[#1B1613] transition-transform duration-150 active:scale-95"
              aria-label="Очистити перепелине яйце"
            >
              <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className="h-24 w-24">
                {/* Smooth inner egg */}
                <rect x="5" y="2" width="6" height="12" fill="#FAF5EA" />
                <rect x="4" y="4" width="8" height="8" fill="#FAF5EA" />
                <rect x="5" y="4" width="2" height="3" fill="#FFFFFF" />

                {/* Speckled shell layers peeling away step by step */}
                {step < 1 && (
                  <>
                    <rect x="5" y="2" width="6" height="4" fill="#CFC4B0" />
                    <rect x="6" y="3" width="2" height="1" fill="#594A3C" />
                  </>
                )}
                {step < 2 && (
                  <>
                    <rect x="4" y="5" width="8" height="4" fill="#D9CEBA" />
                    <rect x="5" y="6" width="2" height="2" fill="#594A3C" />
                    <rect x="10" y="7" width="1" height="1" fill="#594A3C" />
                  </>
                )}
                {step < 3 && (
                  <>
                    <rect x="4" y="9" width="8" height="4" fill="#C7BBA6" />
                    <rect x="5" y="13" width="6" height="1" fill="#B3A48E" />
                    <rect x="7" y="10" width="2" height="2" fill="#594A3C" />
                  </>
                )}
                {/* Flaked shell crumbs on sides */}
                {step >= 1 && <rect x="1" y="12" width="2" height="1" fill="#C7BBA6" />}
                {step >= 2 && <rect x="13" y="11" width="2" height="2" fill="#CFC4B0" />}
                {step >= 3 && <rect x="2" y="14" width="3" height="1" fill="#B3A48E" />}
              </svg>
            </button>
          )}

          {/* === 4. HOLD 2s TO BREW HERBAL TEA === */}
          {target.prepType === 'brew_tea' && (
            <div className="flex flex-col items-center gap-3">
              <button
                type="button"
                disabled={done}
                onPointerDown={(e) => {
                  if (done) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setIsHolding(true);
                  playSoftTap();
                }}
                onPointerUp={() => setIsHolding(false)}
                onPointerCancel={() => setIsHolding(false)}
                onPointerLeave={() => setIsHolding(false)}
                className="relative flex h-40 w-44 flex-col items-center justify-center rounded-2xl border border-[#ECDEC8]/12 bg-[#1B1613] touch-none select-none transition-colors active:border-[#D99B43]/55"
                aria-label="Затисніть, щоб заварити настій"
              >
                <svg viewBox="0 0 18 16" shapeRendering="crispEdges" className="h-24 w-28">
                  {/* Warm rising steam once steeping >= 35% */}
                  {steepPct >= 35 && (
                    <g opacity={Math.min(1, (steepPct - 30) / 50)}>
                      <rect x="6" y="2" width="1" height="2" fill="#EFE5D5" />
                      <rect x="7" y="1" width="1" height="1" fill="#EFE5D5" />
                      <rect x="10" y="2" width="1" height="2" fill="#EFE5D5" />
                      <rect x="11" y="1" width="1" height="1" fill="#EFE5D5" />
                    </g>
                  )}
                  {/* Mug body */}
                  <rect x="3" y="5" width="10" height="9" fill="#8C664F" />
                  <rect x="4" y="6" width="8" height="7" fill="#A87E64" />
                  {/* Handle */}
                  <rect x="13" y="7" width="2" height="5" fill="#8C664F" />
                  <rect x="13" y="8" width="1" height="3" fill="#1B1613" />
                  {/* Steeped liquid inside rim smoothly deepening in color */}
                  <rect x="4" y="5" width="8" height="2" fill="#8DA6B3" />
                  <rect
                    x="4"
                    y="5"
                    width="8"
                    height="2"
                    fill={steepColor}
                    opacity={Math.max(0.12, steepPct / 100)}
                  />
                  {/* Tea bag string */}
                  <rect x="8" y="6" width="1" height="4" fill="#EFE5D5" opacity={0.45} />
                </svg>

                <div className="mt-2 h-2 w-32 overflow-hidden rounded-full bg-[#14110F]">
                  <div
                    className="h-full rounded-full transition-all duration-75"
                    style={{ width: `${steepPct}%`, backgroundColor: steepColor }}
                  />
                </div>
                <span className="mt-1.5 text-[11px] text-[#A99B88] tabular-nums">
                  {done ? 'Заварено!' : isHolding ? `${Math.round(steepPct)}%` : 'Затисніть і тримайте'}
                </span>
              </button>
            </div>
          )}

          {/* === 5. SURPRISE #1: POP SWEET ACORN CAP UPWARD === */}
          {target.prepType === 'pop_acorn' && (
            <div className="flex flex-col items-center gap-3">
              <div
                onPointerDown={handleAcornPointerDown}
                onPointerMove={handleAcornPointerMove}
                onPointerUp={() => {
                  swipeStartRef.current = null;
                }}
                onPointerCancel={() => {
                  swipeStartRef.current = null;
                }}
                className="relative flex h-36 w-40 cursor-grab items-center justify-center rounded-2xl border border-[#ECDEC8]/12 bg-[#1B1613] touch-none select-none"
              >
                <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className="h-24 w-24">
                  {/* Glossy acorn nut body */}
                  <rect x="5" y="7" width="6" height="6" fill="#BA763D" />
                  <rect x="4" y="8" width="8" height="4" fill="#BA763D" />
                  <rect x="6" y="13" width="4" height="1" fill="#8C5327" />
                  <rect x="5" y="8" width="2" height="3" fill="#E3A76B" />
                  {/* Carved acorn cap lifting off */}
                  <g transform={step === 1 ? 'translate(0, -1.6)' : step >= 2 ? 'translate(1.5, -4)' : ''}>
                    <rect x="7" y="2" width="2" height="2" fill="#5C3B22" />
                    <rect x="4" y="4" width="8" height="3" fill="#6E472A" />
                    <rect x="3" y="6" width="10" height="2" fill="#5C3B22" />
                    <rect x="5" y="5" width="2" height="1" fill="#8C5F3C" />
                    <rect x="9" y="5" width="2" height="1" fill="#8C5F3C" />
                  </g>
                </svg>
                {!done && (
                  <span className="pointer-events-none absolute bottom-2 text-[11px] text-[#A99B88]">
                    ↑ Потягніть шапочку вгору
                  </span>
                )}
              </div>
              {!done && (
                <button
                  type="button"
                  onClick={() => {
                    playWalnutCrack(step >= 1);
                    const next = step + 1;
                    setStep(next);
                    if (next >= 2) finishPrep();
                  }}
                  className="min-h-[38px] rounded-xl border border-[#ECDEC8]/12 bg-[#1B1613] px-3.5 py-1.5 text-xs text-[#DFD2BC] hover:bg-[#2B241F]"
                >
                  Зняти шапочку ({step}/2)
                </button>
              )}
            </div>
          )}

          {/* === 6. SURPRISE #2: DRIZZLE GOLDEN HONEY OVER RUSK === */}
          {target.prepType === 'drizzle_honey' && (
            <div className="flex flex-col items-center gap-3">
              <div
                onPointerDown={handleHoneyPointerDown}
                onPointerMove={handleHoneyPointerMove}
                onPointerUp={() => {
                  swipeStartRef.current = null;
                }}
                onPointerCancel={() => {
                  swipeStartRef.current = null;
                }}
                className="relative flex h-36 w-48 cursor-grab flex-col items-center justify-center rounded-2xl border border-[#ECDEC8]/12 bg-[#1B1613] touch-none select-none"
              >
                <svg viewBox="0 0 20 14" shapeRendering="crispEdges" className="h-24 w-32">
                  {/* Crunchy toast rusk */}
                  <rect x="3" y="3" width="14" height="9" fill="#8C582B" />
                  <rect x="4" y="4" width="12" height="7" fill="#D9A86C" />
                  <rect x="5" y="5" width="10" height="5" fill="#E8C28B" />
                  {/* Golden honey ribbon filling smoothly left to right */}
                  {honeyPct > 10 && (
                    <rect
                      x="5"
                      y="5"
                      width={Math.min(10, Math.round((honeyPct / 100) * 10))}
                      height="2"
                      fill="#E3A429"
                    />
                  )}
                  {honeyPct > 30 && (
                    <rect
                      x="5"
                      y="7"
                      width={Math.min(10, Math.round(((honeyPct - 20) / 80) * 10))}
                      height="2"
                      fill="#F5C953"
                    />
                  )}
                  {honeyPct > 55 && (
                    <rect
                      x="6"
                      y="6"
                      width={Math.min(8, Math.round(((honeyPct - 45) / 55) * 8))}
                      height="1"
                      fill="#FFF0A8"
                    />
                  )}
                </svg>
                <div className="mt-1 h-1.5 w-32 overflow-hidden rounded-full bg-[#14110F]">
                  <div
                    className="h-full rounded-full bg-[#E3A429]"
                    style={{ width: `${honeyPct}%` }}
                  />
                </div>
                {!done && (
                  <span className="mt-1 text-[11px] text-[#A99B88]">
                    Проведіть пальцем по сухарику
                  </span>
                )}
              </div>
              {!done && (
                <button
                  type="button"
                  onClick={() => {
                    playHeartPurr();
                    setHoneyPct(100);
                    finishPrep();
                  }}
                  className="min-h-[38px] rounded-xl border border-[#ECDEC8]/12 bg-[#1B1613] px-3.5 py-1.5 text-xs text-[#DFD2BC] hover:bg-[#2B241F]"
                >
                  Полити медом
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
