import React, { useEffect, useRef } from 'react';
import {
  EYE_COLOR_META,
  FEATHER_SHEEN_META,
  MATE_VARIATION_MAP,
} from '../data/gameCatalog';
import { TRINKET_MAP } from '../data/trinkets';
import { getMoonPhaseInfo, MoonPhaseInfo } from '../utils/moonPhase';
import {
  CanvasAnimationMode,
  FeatherSheen,
  GameState,
  LifeStage,
  PetZone,
  WindowViewId,
} from '../types/game';

interface AtticCanvasProps {
  state: GameState;
  animMode: CanvasAnimationMode;
  speechBubble?: { text: string; key: number } | null;
  focusMode?: boolean;
  canvasElementRef?: React.RefObject<HTMLCanvasElement | null>;
  onPetZone: (zone: PetZone, isEgg: boolean) => void;
  onTapMess: () => void;
  onTapMate: () => void;
  onTapNote?: () => void;
}

export type SkyPhase = 'dawn' | 'day' | 'sunset' | 'night';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  kind: 'heart' | 'water' | 'sparkle' | 'note' | 'zzz' | 'warmth' | 'feather' | 'beak_spark';
  color: string;
}

interface StageRenderSpec {
  width: number;
  height: number;
  offsetX: number;
  footY: number;
  flipX: boolean;
  hasBuiltInNest: boolean;
  crown?: { u: number; v: number };
  eye?: { u: number; v: number; r: number };
  scarf?: { u: number; v: number; w: number };
  chest?: { u: number; v: number };
  shoulder?: { u: number; v: number };
  satchel?: { u: number; v: number };
  ring?: { u: number; v: number };
}

// Logical pixel coordinate space (240x180) rendered on a 2x crisp backing canvas (480x360)
// so both attic scenery and the detailed raven sprites stay razor-sharp.
const W = 240;
const H = 180;
const CANVAS_SCALE = 2;

const SPRITE_URLS: Record<LifeStage, string> = {
  egg: '/assets/ravens/egg.png',
  hatchling: '/assets/ravens/hatchling.png',
  fledgling: '/assets/ravens/fledgling.png',
  young: '/assets/ravens/young.png',
  adult: '/assets/ravens/adult.png',
};

const STAGE_RENDER_SPECS: Record<LifeStage, StageRenderSpec> = {
  egg: {
    width: 82,
    height: 74,
    offsetX: -41,
    footY: 162,
    flipX: false,
    hasBuiltInNest: true,
  },
  hatchling: {
    width: 86,
    height: 72,
    offsetX: -43,
    footY: 162,
    flipX: false,
    hasBuiltInNest: true,
    crown: { u: 0.54, v: 0.06 },
    eye: { u: 0.567, v: 0.184, r: 2.3 },
    scarf: { u: 0.43, v: 0.34, w: 0.29 },
    chest: { u: 0.64, v: 0.44 },
    shoulder: { u: 0.44, v: 0.40 },
    satchel: { u: 0.33, v: 0.48 },
  },
  fledgling: {
    width: 78,
    height: 82,
    offsetX: -39,
    footY: 150,
    flipX: true,
    hasBuiltInNest: false,
    crown: { u: 0.64, v: 0.08 },
    eye: { u: 0.68, v: 0.204, r: 2.4 },
    scarf: { u: 0.48, v: 0.35, w: 0.32 },
    chest: { u: 0.72, v: 0.46 },
    shoulder: { u: 0.47, v: 0.40 },
    satchel: { u: 0.36, v: 0.52 },
    ring: { u: 0.615, v: 0.84 },
  },
  young: {
    width: 90,
    height: 87,
    offsetX: -46,
    footY: 150,
    flipX: true,
    hasBuiltInNest: false,
    crown: { u: 0.70, v: 0.045 },
    eye: { u: 0.713, v: 0.117, r: 2.3 },
    scarf: { u: 0.53, v: 0.27, w: 0.27 },
    chest: { u: 0.73, v: 0.40 },
    shoulder: { u: 0.52, v: 0.34 },
    satchel: { u: 0.39, v: 0.49 },
    ring: { u: 0.59, v: 0.82 },
  },
  // Regal sleek adult raven (natively facing right with fluffy throat & long tail)
  adult: {
    width: 100,
    height: 94,
    offsetX: -66,
    footY: 152,
    flipX: false,
    hasBuiltInNest: false,
    crown: { u: 0.74, v: 0.032 },
    eye: { u: 0.769, v: 0.085, r: 2.3 },
    scarf: { u: 0.58, v: 0.25, w: 0.25 },
    chest: { u: 0.77, v: 0.39 },
    shoulder: { u: 0.59, v: 0.33 },
    satchel: { u: 0.47, v: 0.47 },
    ring: { u: 0.62, v: 0.84 },
  },
};

export function resolveSkyPhase(override: GameState['settings']['skyOverride']): SkyPhase {
  if (override !== 'auto') return override;
  const h = new Date().getHours();
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'sunset';
  return 'night';
}

export function resolveRain(override: GameState['settings']['rainOverride']): boolean {
  if (override === 'rain') return true;
  if (override === 'clear') return false;
  const bucket = Math.floor(Date.now() / (1000 * 60 * 60 * 2));
  return (bucket * 17 + 3) % 10 < 2;
}

function detectPetZone(u: number, v: number, stage: LifeStage): PetZone {
  if (stage === 'egg') return 'head_neck';

  if (stage === 'hatchling') {
    if (v <= 0.16 && u >= 0.34 && u <= 0.68) return 'crest_crown';
    if (u >= 0.65 && v >= 0.12 && v <= 0.38) return 'beak';
    if (u >= 0.36 && u <= 0.68 && v <= 0.42) return 'head_neck';
    if (v >= 0.64 || (u <= 0.25 && v >= 0.50)) return 'feet_tail';
    if (u >= 0.55 && v >= 0.38 && v < 0.64) return 'belly';
    return 'back_wing';
  }

  if (stage === 'fledgling') {
    if (v <= 0.17 && u >= 0.42 && u <= 0.76) return 'crest_crown';
    if (u >= 0.74 && v >= 0.12 && v <= 0.38) return 'beak';
    if (u >= 0.42 && u <= 0.76 && v <= 0.42) return 'head_neck';
    if (v >= 0.74 || (u <= 0.26 && v >= 0.56)) return 'feet_tail';
    if (u >= 0.56 && v >= 0.40 && v < 0.74) return 'belly';
    return 'back_wing';
  }

  if (stage === 'young') {
    if (v <= 0.11 && u >= 0.48 && u <= 0.80) return 'crest_crown';
    if (u >= 0.78 && v >= 0.06 && v <= 0.28) return 'beak';
    if (u >= 0.48 && u <= 0.80 && v <= 0.36) return 'head_neck';
    if (v >= 0.74 || (u <= 0.28 && v >= 0.54)) return 'feet_tail';
    if (u >= 0.58 && v >= 0.34 && v < 0.74) return 'belly';
    return 'back_wing';
  }

  // adult (tall sleek silhouette facing right with long tail to the left)
  if (v <= 0.095 && u >= 0.54 && u <= 0.84) return 'crest_crown';
  if (u >= 0.82 && v >= 0.04 && v <= 0.26) return 'beak';
  if (u >= 0.54 && u <= 0.84 && v <= 0.34) return 'head_neck';
  if (v >= 0.74 || (u <= 0.34 && v >= 0.50)) return 'feet_tail';
  if (u >= 0.62 && v >= 0.33 && v < 0.74) return 'belly';
  return 'back_wing';
}

function drawBitmap(
  ctx: CanvasRenderingContext2D,
  grid: string[],
  palette: Record<string, string>,
  ox: number,
  oy: number,
  scale = 1,
  flipX = false
) {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  for (let y = 0; y < rows; y++) {
    const row = grid[y];
    for (let x = 0; x < cols; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = palette[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      const dx = flipX ? cols - 1 - x : x;
      ctx.fillRect(
        Math.round(ox + dx * scale),
        Math.round(oy + y * scale),
        scale,
        scale
      );
    }
  }
}

/**
 * Generates and caches a tinted, optionally horizontally flipped offscreen canvas
 * for a given life stage and genetic feather sheen.
 * Dark colorings stay visually obsidian-black in base & shadows with restrained sheen
 * strictly on feather highlights/edges, while preserving outlines, twig nests, and eye details.
 */
function buildTintedSpriteCanvas(
  img: HTMLImageElement,
  stage: LifeStage,
  sheen: FeatherSheen,
  flipX: boolean
): HTMLCanvasElement {
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  const off = document.createElement('canvas');
  off.width = sw;
  off.height = sh;
  const octx = off.getContext('2d');
  if (!octx) return off;

  octx.imageSmoothingEnabled = false;
  if (flipX) {
    octx.translate(sw, 0);
    octx.scale(-1, 1);
  }
  octx.drawImage(img, 0, 0);
  octx.setTransform(1, 0, 0, 1, 0, 0);

  if (stage === 'egg') return off;

  const imgData = octx.getImageData(0, 0, sw, sh);
  const d = imgData.data;
  // Unmodified copy for accurate neighbor/edge sampling (white-tips frost detection)
  const orig = new Uint8ClampedArray(d);

  // Determine which direction the drawn sprite is facing (uForward = 0 at tail, 1 at beak)
  const facesRight = stage === 'hatchling' || stage === 'adult' ? !flipX : flipX;
  const spec = STAGE_RENDER_SPECS[stage];
  const eyeU = spec.eye ? (facesRight ? spec.eye.u : 1 - spec.eye.u) : -1;
  const eyeV = spec.eye ? spec.eye.v : -1;

  const sampleLum = (pxX: number, pxY: number): number => {
    if (pxX < 0 || pxX >= sw || pxY < 0 || pxY >= sh) return -1;
    const i = (pxY * sw + pxX) * 4;
    if (orig[i + 3] < 128) return -1;
    return 0.299 * orig[i] + 0.587 * orig[i + 1] + 0.114 * orig[i + 2];
  };

  for (let y = 0; y < sh; y++) {
    const v = y / sh;
    for (let x = 0; x < sw; x++) {
      const idx = (y * sw + x) * 4;
      const a = orig[idx + 3];
      if (a < 128) continue;

      const r = orig[idx];
      const g = orig[idx + 1];
      const b = orig[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const u = x / sw;
      const uForward = facesRight ? u : 1 - u;

      // Never recolor the hatchling's built-in warm brown/moss twig nest
      const inHatchlingNest = stage === 'hatchling' && v >= 0.52 && b - r < 4;
      if (inHatchlingNest) continue;

      // Protect eye region on milky-white so dark eye & glint remain crisp
      const nearEye =
        eyeU >= 0 && Math.hypot(u - eyeU, v - eyeV) < 0.055;

      const isFeather = b - r >= 4 && b >= g - 2 && lum >= 15 && lum <= 145;

      // Special gentle outline + beak/talon harmonization for milky-white
      if (!isFeather) {
        if (sheen === 'milky-white' && !nearEye && !(stage === 'hatchling' && v >= 0.52)) {
          if (lum < 18) {
            // Soften harsh pure-black outlines slightly to warm charcoal
            d[idx] = 44;
            d[idx + 1] = 40;
            d[idx + 2] = 36;
          } else if (lum <= 120 && Math.abs(r - b) < 14 && b >= r - 6) {
            // Lighten dark slate beak & talons to warm ivory-taupe
            const tNorm = Math.max(0, Math.min(1, (lum - 18) / 76));
            d[idx] = Math.round(118 + tNorm * 78);
            d[idx + 1] = Math.round(110 + tNorm * 74);
            d[idx + 2] = Math.round(98 + tNorm * 68);
          }
        }
        continue;
      }

      // Highlight mask: 0 in base/shadows (lum <= 34), rising smoothly to 1 on bright feather ridges
      const hi = Math.max(0, Math.min(1, (lum - 34) / 46));
      let nr = r;
      let ng = g;
      let nb = b;

      if (sheen === 'classic-black') {
        // True deep obsidian-black with crisp soft graphite highlights
        nr = lum * 0.72 + hi * 7;
        ng = lum * 0.74 + hi * 8;
        nb = lum * 0.80 + hi * 11;
      } else if (sheen === 'midnight-blue') {
        // Visually black body with restrained cold dark-navy sheen strictly on feather highlights
        const h = Math.max(0, (hi - 0.08) / 0.92);
        nr = lum * 0.68 + h * 11;
        ng = lum * 0.73 + h * 22;
        nb = lum * 0.84 + h * 48;
      } else if (sheen === 'emerald') {
        // Visually obsidian-black body with restrained muted pine-emerald glint ONLY on highlights
        const h = Math.max(0, (hi - 0.14) / 0.86);
        nr = lum * 0.66 + h * 3;
        ng = lum * 0.73 + h * 35;
        nb = lum * 0.74 + h * 23;
      } else if (sheen === 'purple') {
        // Visually black body with delicate muted blackberry-plum sheen strictly on highlights
        const h = Math.max(0, (hi - 0.10) / 0.90);
        nr = lum * 0.71 + h * 26;
        ng = lum * 0.67 + h * 5;
        nb = lum * 0.79 + h * 37;
      } else if (sheen === 'white-tips') {
        // Obsidian-black base with crisp silver-white frost strictly along wing primary & tail tips
        nr = lum * 0.72 + hi * 7;
        ng = lum * 0.74 + hi * 8;
        nb = lum * 0.81 + hi * 12;

        const inPrimaryZone =
          (stage === 'adult' && uForward < 0.44 && v > 0.44 && v < 0.92) ||
          (stage === 'young' && uForward < 0.42 && v > 0.44 && v < 0.90) ||
          (stage === 'fledgling' && uForward < 0.44 && v > 0.46 && v < 0.88) ||
          (stage === 'hatchling' && uForward < 0.46 && v > 0.34 && v < 0.56);

        if (inPrimaryZone && lum >= 36) {
          const tailStep = facesRight ? -1 : 1;
          const lumDown1 = sampleLum(x, y + 1);
          const lumDown2 = sampleLum(x, y + 2);
          const lumBack1 = sampleLum(x + tailStep, y);
          const lumBack2 = sampleLum(x + tailStep * 2, y);

          const isFeatherEdge =
            lumDown1 < 0 ||
            lumBack1 < 0 ||
            lum - lumDown1 >= 8 ||
            lum - lumDown2 >= 11 ||
            lum - lumBack1 >= 8 ||
            lum - lumBack2 >= 11;

          const isBrightTip = lum >= 54 && uForward < 0.36;

          if (isFeatherEdge || isBrightTip) {
            const frost = Math.min(0.88, 0.58 + hi * 0.34);
            nr = nr + (226 - nr) * frost;
            ng = ng + (231 - ng) * frost;
            nb = nb + (240 - nb) * frost;
          }
        }
      } else if (sheen === 'ash-gray') {
        // Noble smoky slate-gray plumage with darker smoky charcoal head/outer wing/tail
        const norm = Math.max(0, Math.min(1, (lum - 16) / 66));
        const inHeadHood = uForward > 0.56 && v < 0.34;
        const inTailDark = uForward < 0.24 && v > 0.62;
        const hoodFactor = inHeadHood ? 0.68 : inTailDark ? 0.74 : 1.0;
        const target = (66 + norm * 78) * hoodFactor;
        nr = target * 0.97;
        ng = target * 0.99;
        nb = target * 1.04;
      } else if (sheen === 'milky-white') {
        // Rare warm ivory / muted snow with gentle taupe-gray feather shadows
        const norm = Math.max(0, Math.min(1, (lum - 16) / 64));
        nr = 166 + norm * 78;
        ng = 158 + norm * 76;
        nb = 146 + norm * 74;
      } else if (sheen === 'mother-of-pearl') {
        // Rare deep obsidian raven with restrained oil-slick iridescence (steel-blue / dark pine / muted bronze-plum)
        const h = Math.max(0, (hi - 0.12) / 0.88);
        const phase = (uForward * 2.5 + v * 1.7) * Math.PI;
        const wBlue = Math.max(0, Math.cos(phase));
        const wPine = Math.max(0, Math.cos(phase - (Math.PI * 2) / 3));
        const wPlum = Math.max(0, Math.cos(phase - (Math.PI * 4) / 3));
        const wSum = wBlue + wPine + wPlum + 0.001;

        const addR = (wBlue * 10 + wPine * 5 + wPlum * 29) / wSum;
        const addG = (wBlue * 23 + wPine * 35 + wPlum * 15) / wSum;
        const addB = (wBlue * 45 + wPine * 28 + wPlum * 32) / wSum;

        nr = lum * 0.68 + h * addR;
        ng = lum * 0.71 + h * addG;
        nb = lum * 0.77 + h * addB;
      }

      d[idx] = Math.max(0, Math.min(255, Math.round(nr)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(ng)));
      d[idx + 2] = Math.max(0, Math.min(255, Math.round(nb)));
    }
  }

  octx.putImageData(imgData, 0, 0);
  return off;
}

export const AtticCanvas: React.FC<AtticCanvasProps> = ({
  state,
  animMode,
  speechBubble,
  focusMode = false,
  canvasElementRef,
  onPetZone,
  onTapMess,
  onTapMate,
  onTapNote,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const stateRef = useRef(state);
  const animModeRef = useRef(animMode);
  const focusModeRef = useRef(focusMode);
  const speechBubbleRef = useRef<{ text: string; key: number; startedAt: number } | null>(null);
  const imagesRef = useRef<Partial<Record<LifeStage, HTMLImageElement>>>({});
  const tintedCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const ravenRectRef = useRef<{ x: number; y: number; w: number; h: number; stage: LifeStage } | null>(null);
  const petDragRef = useRef<{
    active: boolean;
    pointerId: number;
    lastX: number;
    lastY: number;
    accumDist: number;
    lastEmitAt: number;
    isEgg: boolean;
  }>({
    active: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
    accumDist: 0,
    lastEmitAt: 0,
    isEgg: false,
  });

  stateRef.current = state;
  animModeRef.current = animMode;
  focusModeRef.current = focusMode;

  useEffect(() => {
    if (!speechBubble) {
      speechBubbleRef.current = null;
      return;
    }
    speechBubbleRef.current = {
      text: speechBubble.text,
      key: speechBubble.key,
      startedAt: performance.now(),
    };
  }, [speechBubble]);

  const spawnZoneParticles = (zone: PetZone, isEgg: boolean, pxPos: number, pyPos: number) => {
    if (isEgg) {
      for (let i = 0; i < 4; i++) {
        particlesRef.current.push({
          x: pxPos + (Math.random() * 16 - 8),
          y: pyPos + (Math.random() * 12 - 6),
          vx: (Math.random() - 0.5) * 0.25,
          vy: -0.35 - Math.random() * 0.22,
          life: 0,
          maxLife: 34 + Math.random() * 14,
          kind: 'warmth',
          color: i % 2 === 0 ? '#F2BE63' : '#FFF0B8',
        });
      }
      return;
    }

    if (zone === 'head_neck') {
      for (let i = 0; i < 3; i++) {
        particlesRef.current.push({
          x: pxPos + (Math.random() * 18 - 9),
          y: pyPos - 4 + (Math.random() * 8 - 4),
          vx: (Math.random() - 0.5) * 0.24,
          vy: -0.45 - Math.random() * 0.2,
          life: 0,
          maxLife: 42 + Math.random() * 14,
          kind: 'heart',
          color: i % 2 === 0 ? '#D47272' : '#E8A592',
        });
      }
    } else if (zone === 'back_wing') {
      for (let i = 0; i < 4; i++) {
        particlesRef.current.push({
          x: pxPos + (Math.random() * 16 - 8),
          y: pyPos + (Math.random() * 10 - 5),
          vx: (Math.random() - 0.5) * 0.22,
          vy: -0.28 - Math.random() * 0.18,
          life: 0,
          maxLife: 34 + Math.random() * 14,
          kind: 'sparkle',
          color: i % 2 === 0 ? '#F5EBDC' : '#E8C57B',
        });
      }
    } else if (zone === 'beak') {
      for (let i = 0; i < 4; i++) {
        const angle = (Math.PI * 2 * i) / 4 + Math.random() * 0.5;
        particlesRef.current.push({
          x: pxPos + 2,
          y: pyPos,
          vx: Math.cos(angle) * 0.75,
          vy: Math.sin(angle) * 0.65 - 0.2,
          life: 0,
          maxLife: 22 + Math.random() * 10,
          kind: 'beak_spark',
          color: i % 2 === 0 ? '#FFF2C6' : '#E8B854',
        });
      }
    } else if (zone === 'feet_tail') {
      for (let i = 0; i < 3; i++) {
        particlesRef.current.push({
          x: pxPos + (Math.random() * 14 - 7),
          y: pyPos - 2,
          vx: (Math.random() - 0.5) * 0.85,
          vy: -0.6 - Math.random() * 0.35,
          life: 0,
          maxLife: 36 + Math.random() * 14,
          kind: 'feather',
          color: i % 2 === 0 ? '#3E4D6B' : '#7B8CA6',
        });
      }
    } else if (zone === 'belly') {
      for (let i = 0; i < 2; i++) {
        particlesRef.current.push({
          x: pxPos + (Math.random() * 14 - 7),
          y: pyPos - 4,
          vx: 0.18 + Math.random() * 0.12,
          vy: -0.34 - Math.random() * 0.14,
          life: 0,
          maxLife: 44 + Math.random() * 12,
          kind: 'note',
          color: '#EBC882',
        });
      }
    } else if (zone === 'crest_crown') {
      for (let i = 0; i < 4; i++) {
        particlesRef.current.push({
          x: pxPos + (Math.random() * 14 - 7),
          y: pyPos - 6,
          vx: (Math.random() - 0.5) * 0.45,
          vy: -0.45 - Math.random() * 0.22,
          life: 0,
          maxLife: 34 + Math.random() * 12,
          kind: i === 0 ? 'feather' : 'sparkle',
          color: i === 0 ? '#5C7099' : '#F2C96B',
        });
      }
    }

    // Extra warm hearts when touching this raven's individual favorite zone
    if (zone === stateRef.current.currentRaven.favoriteTouchZone) {
      for (let i = 0; i < 2; i++) {
        particlesRef.current.push({
          x: pxPos + (Math.random() * 16 - 8),
          y: pyPos - 8 + (Math.random() * 6 - 3),
          vx: (Math.random() - 0.5) * 0.22,
          vy: -0.52 - Math.random() * 0.2,
          life: 0,
          maxLife: 46 + Math.random() * 12,
          kind: 'heart',
          color: i === 0 ? '#E8B854' : '#D47272',
        });
      }
    }
  };

  // Preload all 5 extracted stage sprites once
  useEffect(() => {
    let active = true;
    const stages: LifeStage[] = ['egg', 'hatchling', 'fledgling', 'young', 'adult'];
    stages.forEach((stage) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (!active) return;
        imagesRef.current[stage] = img;
      };
      img.src = SPRITE_URLS[stage];
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const cx = 108;
    const cy = 96;
    if (animMode === 'petted' || animMode === 'mate_greet') {
      for (let i = 0; i < 5; i++) {
        particlesRef.current.push({
          x: cx + (Math.random() * 44 - 22),
          y: cy - 18 + Math.random() * 14,
          vx: (Math.random() - 0.5) * 0.22,
          vy: -0.42 - Math.random() * 0.22,
          life: 0,
          maxLife: 48 + Math.random() * 20,
          kind: 'heart',
          color: i % 2 === 0 ? '#D47272' : '#E8A592',
        });
      }
    } else if (animMode === 'bathing') {
      for (let i = 0; i < 16; i++) {
        particlesRef.current.push({
          x: cx + (Math.random() * 42 - 21),
          y: cy + 20,
          vx: (Math.random() - 0.5) * 1.15,
          vy: -1.1 - Math.random() * 0.9,
          life: 0,
          maxLife: 30 + Math.random() * 14,
          kind: 'water',
          color: i % 2 === 0 ? '#9EC8DE' : '#DFF2FA',
        });
      }
    } else if (animMode === 'brushing' || animMode === 'warming') {
      for (let i = 0; i < 9; i++) {
        particlesRef.current.push({
          x: cx + (Math.random() * 44 - 22),
          y: cy + (Math.random() * 26 - 14),
          vx: (Math.random() - 0.5) * 0.22,
          vy: -0.32 - Math.random() * 0.2,
          life: 0,
          maxLife: 40 + Math.random() * 18,
          kind: animMode === 'warming' ? 'warmth' : 'sparkle',
          color: animMode === 'warming' ? '#F2BE63' : '#F5EBDC',
        });
      }
    } else if (animMode === 'lullaby') {
      for (let i = 0; i < 5; i++) {
        particlesRef.current.push({
          x: cx - 16 + i * 9,
          y: cy - 10,
          vx: 0.16,
          vy: -0.32 - i * 0.04,
          life: -i * 6,
          maxLife: 58,
          kind: 'note',
          color: '#EBC882',
        });
      }
    }
  }, [animMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let frame = 0;
    let lastDraw = 0;

    const raindrops = Array.from({ length: 30 }, (_, i) => ({
      x: 68 + ((i * 31) % 126),
      y: 12 + ((i * 21) % 108),
      speed: 1.7 + (i % 3) * 0.4,
    }));
    const dustMotes = Array.from({ length: 12 }, (_, i) => ({
      x: 20 + ((i * 23) % 200),
      y: 26 + ((i * 19) % 118),
      phase: i * 1.15,
    }));

    const px = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    const getTintedSprite = (
      stage: LifeStage,
      sheen: FeatherSheen,
      flipX: boolean
    ): HTMLCanvasElement | null => {
      const img = imagesRef.current[stage];
      if (!img || !img.complete || img.naturalWidth === 0) return null;
      const key = `${stage}:${sheen}:${flipX ? 'R' : 'L'}`;
      const existing = tintedCacheRef.current.get(key);
      if (existing) return existing;
      const built = buildTintedSpriteCanvas(img, stage, sheen, flipX);
      tintedCacheRef.current.set(key, built);
      return built;
    };

    // ==================== 6 WINDOW VIEWS (TIME OF DAY + RAIN AWARE) ====================
    const drawSkyAndWindow = (
      sky: SkyPhase,
      raining: boolean,
      view: WindowViewId,
      t: number
    ) => {
      const wx = 66;
      const wy = 12;
      const ww = 130;
      const wh = 114;

      // Clip everything strictly inside the window opening
      ctx.save();
      ctx.beginPath();
      ctx.rect(wx, wy, ww, wh);
      ctx.clip();

      const palettes: Record<SkyPhase, string[]> = {
        dawn: ['#2E2942', '#4D3E59', '#7D5863', '#B57B66', '#D6A47A', '#E3C093'],
        day: ['#516D82', '#68869B', '#84A0B0', '#A0B7C2', '#B9C8CB', '#CBD4CE'],
        sunset: ['#201E38', '#3E2E52', '#734154', '#A85B50', '#CE8155', '#E2AC6B'],
        night: ['#0A0F1D', '#10182B', '#162138', '#1D2A45', '#253554', '#2D3F61'],
      };
      const bands = palettes[sky];
      const bandH = Math.ceil(wh / bands.length);
      bands.forEach((col, i) => {
        px(wx, wy + i * bandH, ww, bandH + 1, col);
      });

      // Stars at night / dawn (extra crisp for starry_observatory)
      if (sky === 'night' || sky === 'dawn' || (view === 'starry_observatory' && sky === 'sunset')) {
        const starCoords = [
          [78, 22], [92, 32], [108, 20], [126, 30], [144, 19],
          [160, 28], [178, 23], [84, 46], [152, 42], [174, 40],
          [116, 40], [136, 24], [100, 50], [164, 52],
        ];
        starCoords.forEach(([sx, sy], i) => {
          const twinkle = Math.sin(t * 0.055 + i * 1.7) > 0.25;
          px(
            sx,
            sy,
            twinkle && i % 3 === 0 ? 2 : 1,
            1,
            twinkle
              ? sky === 'night'
                ? '#FAF0DA'
                : 'rgba(250,240,218,0.65)'
              : 'rgba(250,240,218,0.28)'
          );
        });
      }

      // Pixel-accurate real lunar phase renderer (waxing/waning crescent, quarters, gibbous, full & new moon)
      const drawRealPixelMoon = (
        cx: number,
        cy: number,
        radius: number,
        moon: MoonPhaseInfo,
        alphaScale = 1
      ) => {
        const theta = moon.phase * Math.PI * 2;
        const sunX = Math.sin(theta);
        const sunZ = -Math.cos(theta);

        ctx.save();
        ctx.globalAlpha = alphaScale;

        // Soft glowing aura around gibbous / full moon
        if (moon.illumination > 0.65) {
          const haloAlpha = (moon.isFullMoon ? 0.2 : 0.11) * moon.illumination;
          ctx.fillStyle = `rgba(244, 232, 200, ${haloAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(cx, cy, radius * (moon.isFullMoon ? 2.15 : 1.75), 0, Math.PI * 2);
          ctx.fill();
        }

        const rCeil = Math.ceil(radius);
        for (let dy = -rCeil; dy <= rCeil; dy++) {
          for (let dx = -rCeil; dx <= rCeil; dx++) {
            const distSq = dx * dx + dy * dy;
            if (distSq > radius * radius + 0.35) continue;

            const nx = dx / radius;
            const ny = dy / radius;
            const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
            const lit = nx * sunX + nz * sunZ;

            if (lit > 0.04) {
              // Subtle deterministic lunar maria craters
              const craterHash = Math.abs((dx * 13 + dy * 29) % 17);
              const isCrater =
                radius >= 5 &&
                ((dx === -2 && dy === -1) ||
                  (dx === 1 && dy === 2) ||
                  (dx === 2 && dy === -2) ||
                  (craterHash === 0 && distSq < radius * radius * 0.65));

              if (isCrater) {
                px(cx + dx, cy + dy, 1, 1, '#CFC2A3');
              } else if (lit > 0.35) {
                px(cx + dx, cy + dy, 1, 1, '#F5ECD6');
              } else {
                px(cx + dx, cy + dy, 1, 1, '#DED1B2');
              }
            } else {
              // Delicate earthshine outline so new moon & thin crescent remain subtly readable
              const rim = distSq >= (radius - 1.15) * (radius - 1.15);
              px(
                cx + dx,
                cy + dy,
                1,
                1,
                rim ? 'rgba(182, 194, 218, 0.22)' : 'rgba(128, 142, 170, 0.1)'
              );
            }
          }
        }
        ctx.restore();
      };

      const moon = getMoonPhaseInfo();

      // Celestial body (real moon phase / sun / clouds) tailored per landscape
      if (view === 'pine_forest' && (sky === 'night' || sky === 'dawn' || sky === 'sunset')) {
        drawRealPixelMoon(154, 34, 8, moon, sky === 'night' ? 1 : 0.78);
      } else if (sky === 'night') {
        drawRealPixelMoon(166, 28, 6.5, moon, 1);
      } else if (sky === 'sunset' || sky === 'dawn') {
        const sunY = view === 'night_lighthouse' ? 66 : 74;
        px(120, sunY, 16, 14, '#F5CB7D');
        px(123, sunY - 2, 10, 2, '#F5CB7D');
        if (sky === 'sunset') {
          drawRealPixelMoon(172, 24, 5, moon, 0.62);
        }
      } else {
        const drift = Math.floor((t * 0.08) % 150);
        const cx1 = wx + ((drift + 12) % 120) - 14;
        const cx2 = wx + ((drift + 78) % 120) - 14;
        px(cx1, 28, 24, 5, 'rgba(238, 235, 228, 0.45)');
        px(cx1 + 4, 25, 14, 3, 'rgba(238, 235, 228, 0.5)');
        px(cx2, 42, 20, 4, 'rgba(238, 235, 228, 0.35)');
      }

      const farTone = sky === 'day' ? '#495C62' : sky === 'night' ? '#111728' : '#2C2736';
      const midTone = sky === 'day' ? '#3B4D4F' : sky === 'night' ? '#0E1322' : '#231E2D';
      const nearTone = sky === 'day' ? '#2A3B38' : sky === 'night' ? '#090D17' : '#181520';

      if (view === 'old_town') {
        for (let x = wx; x < wx + ww; x += 2) {
          const h1 = 30 + Math.floor(Math.sin(x * 0.055) * 7 + Math.cos(x * 0.025) * 4);
          px(x, wy + wh - h1, 2, h1, farTone);
        }

        px(86, 78, 16, 48, nearTone);
        px(89, 72, 10, 6, nearTone);
        px(91, 64, 6, 8, nearTone);
        px(93, 56, 2, 8, nearTone);
        px(105, 92, 18, 34, nearTone);
        px(108, 88, 12, 4, nearTone);
        px(126, 96, 14, 30, nearTone);
        px(129, 92, 8, 4, nearTone);

        const pines = [74, 146, 155, 165, 175, 185];
        pines.forEach((pxX, idx) => {
          const topY = 82 + (idx % 3) * 4;
          px(pxX, topY, 2, 44, nearTone);
          px(pxX - 3, topY + 6, 8, 5, nearTone);
          px(pxX - 4, topY + 12, 10, 6, nearTone);
          px(pxX - 5, topY + 19, 12, 25, nearTone);
        });

        if (sky !== 'day') {
          const lit = '#E8B65D';
          px(93, 86, 2, 3, lit);
          px(110, 98, 2, 2, lit);
          px(116, 98, 2, 2, lit);
          px(110, 104, 2, 2, '#C78A3B');
          px(131, 102, 2, 2, lit);
        }
      } else if (view === 'pine_forest') {
        // Distant misty ridge
        for (let x = wx; x < wx + ww; x += 2) {
          const h1 = 44 + Math.floor(Math.sin(x * 0.04) * 8);
          px(x, wy + wh - h1, 2, h1, farTone);
        }
        // Back row of tall dark spruces
        const backTrees = [72, 84, 98, 114, 128, 142, 158, 174, 188];
        backTrees.forEach((tx, i) => {
          const ty = 56 + (i % 3) * 6;
          px(tx, ty, 2, 70, midTone);
          px(tx - 3, ty + 6, 8, 6, midTone);
          px(tx - 5, ty + 13, 12, 8, midTone);
          px(tx - 7, ty + 22, 16, 48, midTone);
        });
        // Rolling mist ribbon drifting gently between tree layers
        const mistShift = Math.sin(t * 0.02) * 8;
        px(wx - 4 + mistShift, 84, 72, 7, 'rgba(216, 224, 232, 0.16)');
        px(wx + 48 - mistShift * 0.7, 90, 90, 9, 'rgba(216, 224, 232, 0.18)');
        px(wx + 12 + mistShift * 0.5, 98, 110, 6, 'rgba(216, 224, 232, 0.12)');
        // Foreground dense pine silhouettes
        const frontTrees = [69, 81, 95, 111, 127, 144, 162, 178, 191];
        frontTrees.forEach((tx, i) => {
          const ty = 72 + ((i * 7) % 14);
          px(tx, ty, 2, 56, nearTone);
          px(tx - 3, ty + 5, 8, 5, nearTone);
          px(tx - 5, ty + 11, 12, 7, nearTone);
          px(tx - 7, ty + 19, 16, 38, nearTone);
        });
        // Soft forest fireflies at night/sunset
        if (sky === 'night' || sky === 'sunset') {
          const flies = [
            [86, 102], [118, 96], [148, 108], [170, 98],
          ];
          flies.forEach(([fx, fy], idx) => {
            const glow = Math.sin(t * 0.09 + idx * 2.1) > 0.1;
            if (glow) {
              px(fx + Math.sin(t * 0.04 + idx) * 3, fy + Math.cos(t * 0.05 + idx) * 2, 2, 2, '#EBD07E');
            }
          });
        }
      } else if (view === 'night_lighthouse') {
        // Sea horizon & shimmering waves
        const seaY = 86;
        const seaTop = sky === 'day' ? '#36586B' : sky === 'night' ? '#0E1C2E' : '#26293D';
        const seaMid = sky === 'day' ? '#2A4859' : sky === 'night' ? '#0A1524' : '#1E2033';
        const seaDeep = sky === 'day' ? '#213B4A' : sky === 'night' ? '#070F1B' : '#161726';
        px(wx, seaY, ww, 10, seaTop);
        px(wx, seaY + 10, ww, 14, seaMid);
        px(wx, seaY + 24, ww, 20, seaDeep);

        // Animated gentle ocean wave sparkles
        const waveCol = sky === 'day' ? 'rgba(215, 232, 240, 0.42)' : 'rgba(232, 212, 165, 0.32)';
        for (let i = 0; i < 9; i++) {
          const wyWave = seaY + 3 + (i % 5) * 7;
          const wxWave = wx + 8 + ((i * 23 + Math.floor(t * 0.25)) % (ww - 24));
          px(wxWave, wyWave, 8 + (i % 3) * 3, 1, waveCol);
        }

        // Rocky dark headland cliff on left-center
        px(66, 84, 44, 42, nearTone);
        px(72, 78, 32, 8, nearTone);
        px(78, 74, 20, 6, nearTone);
        px(110, 92, 12, 34, nearTone);

        // Striped stone lighthouse tower on the cliff
        const lx = 84;
        const ly = 44;
        // Rotating warm golden light beam (stronger at dusk/night, subtle at dawn/day)
        const beamAngle = Math.sin(t * 0.032);
        const beamAlpha = sky === 'day' ? 0.1 : 0.22 + Math.abs(beamAngle) * 0.08;
        ctx.fillStyle = `rgba(246, 212, 122, ${beamAlpha})`;
        ctx.beginPath();
        ctx.moveTo(lx + 4, ly + 4);
        if (beamAngle >= 0) {
          ctx.lineTo(wx + ww + 8, ly - 10 + beamAngle * 14);
          ctx.lineTo(wx + ww + 8, ly + 18 + beamAngle * 14);
        } else {
          ctx.lineTo(wx - 8, ly - 8 - beamAngle * 12);
          ctx.lineTo(wx - 8, ly + 16 - beamAngle * 12);
        }
        ctx.closePath();
        ctx.fill();

        // Tower body
        px(lx + 1, ly + 8, 7, 26, '#CFC6B8');
        px(lx, ly + 22, 9, 12, '#CFC6B8');
        // Red-rust stripes
        px(lx + 1, ly + 13, 7, 4, '#8A3B36');
        px(lx, ly + 24, 9, 4, '#8A3B36');
        // Lantern gallery & dome
        px(lx, ly + 6, 9, 2, '#2B2420');
        px(lx + 2, ly + 2, 5, 4, '#FCE49A');
        px(lx + 1, ly, 7, 2, '#6E2B27');
        px(lx + 3, ly - 2, 3, 2, '#6E2B27');
        // Warm glow halo around lamp
        ctx.fillStyle = 'rgba(246, 212, 122, 0.35)';
        ctx.beginPath();
        ctx.arc(lx + 4.5, ly + 4, 7, 0, Math.PI * 2);
        ctx.fill();

        // Tiny keeper cottage beside lighthouse
        px(95, 70, 10, 8, nearTone);
        px(97, 73, 2, 2, '#E8B65D');
      } else if (view === 'misty_mountains') {
        // 3 layered alpine mountain ridges with snow tips and drifting clouds
        const snowCol =
          sky === 'sunset'
            ? '#E6B89C'
            : sky === 'dawn'
              ? '#E3C3B0'
              : sky === 'day'
                ? '#E8ECEE'
                : '#8E9DB5';
        // Back tall peaks
        for (let x = wx; x < wx + ww; x++) {
          const rel = x - wx;
          const p1 = Math.max(0, 62 - Math.abs(rel - 36) * 1.15);
          const p2 = Math.max(0, 74 - Math.abs(rel - 92) * 1.1);
          const hPeak = Math.max(24, Math.floor(Math.max(p1, p2)));
          const topY = wy + wh - hPeak;
          px(x, topY, 1, hPeak, farTone);
          if (hPeak > 52) {
            px(x, topY, 1, Math.min(8, hPeak - 48), snowCol);
          }
        }
        // High cloud ribbon drifting across peaks
        const cShift = (t * 0.12) % 160;
        const c1 = wx - 30 + cShift;
        const c2 = wx - 30 + ((cShift + 84) % 160);
        px(c1, 64, 34, 4, 'rgba(235, 232, 228, 0.24)');
        px(c1 + 6, 61, 20, 3, 'rgba(235, 232, 228, 0.28)');
        px(c2, 74, 40, 4, 'rgba(235, 232, 228, 0.2)');
        // Mid ridge
        for (let x = wx; x < wx + ww; x++) {
          const rel = x - wx;
          const p1 = Math.max(0, 48 - Math.abs(rel - 18) * 0.9);
          const p2 = Math.max(0, 52 - Math.abs(rel - 66) * 0.95);
          const p3 = Math.max(0, 46 - Math.abs(rel - 118) * 0.85);
          const hPeak = Math.max(18, Math.floor(Math.max(p1, p2, p3)));
          px(x, wy + wh - hPeak, 1, hPeak, midTone);
        }
        // Low valley fog
        px(wx, 94, ww, 10, 'rgba(220, 226, 234, 0.16)');
        px(wx, 102, ww, 8, 'rgba(220, 226, 234, 0.11)');
        // Near dark foothills
        for (let x = wx; x < wx + ww; x += 2) {
          const hNear = 20 + Math.floor(Math.sin(x * 0.06) * 6 + Math.cos(x * 0.03) * 4);
          px(x, wy + wh - hNear, 2, hNear, nearTone);
        }
      } else if (view === 'starry_observatory') {
        // Surprise #1: Hilltop astronomical observatory dome + periodic shooting star!
        if (sky !== 'day') {
          const cycle = t % 180;
          if (cycle < 22) {
            const sx = 175 - cycle * 3.8;
            const sy = 20 + cycle * 1.4;
            px(sx, sy, 2, 2, '#FFF4D2');
            px(sx + 3, sy - 1, 3, 1, 'rgba(255, 244, 210, 0.65)');
            px(sx + 7, sy - 2, 4, 1, 'rgba(255, 244, 210, 0.3)');
          }
        }
        // Soft rolling hills
        for (let x = wx; x < wx + ww; x += 2) {
          const h1 = 34 + Math.floor(Math.sin((x - 60) * 0.045) * 10);
          px(x, wy + wh - h1, 2, h1, farTone);
        }
        // Hill crest on right-center for observatory
        for (let x = wx; x < wx + ww; x += 2) {
          const rel = x - 144;
          const h2 = Math.max(18, Math.floor(38 - (rel * rel) / 140));
          px(x, wy + wh - h2, 2, h2, nearTone);
        }
        // Observatory base & rounded dome
        const ox = 131;
        const oy = 68;
        px(ox, oy + 12, 26, 16, midTone);
        px(ox + 2, oy + 12, 22, 14, '#2C2A38');
        // Brass dome arch
        px(ox + 2, oy + 6, 22, 7, '#4B485C');
        px(ox + 5, oy + 2, 16, 5, '#5E5970');
        px(ox + 9, oy, 8, 3, '#756F8A');
        // Dome slit & protruding telescope tube
        px(ox + 12, oy + 1, 3, 10, '#121118');
        px(ox + 14, oy - 3, 7, 2, '#C99E54');
        px(ox + 19, oy - 5, 3, 2, '#E8C57B');
        // Warm arched observatory windows
        if (sky !== 'day') {
          px(ox + 6, oy + 17, 3, 4, '#E8B65D');
          px(ox + 17, oy + 17, 3, 4, '#E8B65D');
        }
        // Tall slender cypress silhouettes flanking the hill
        const cypresses = [82, 92, 114, 168, 178];
        cypresses.forEach((cx, i) => {
          const ch = 22 + (i % 2) * 8;
          const cy = wy + wh - 18 - ch;
          px(cx, cy + 2, 4, ch, nearTone);
          px(cx + 1, cy, 2, 3, nearTone);
        });
      } else if (view === 'botanical_greenhouse') {
        // Surprise #2: Warm Victorian glass conservatory glowing in a misty garden
        for (let x = wx; x < wx + ww; x += 2) {
          const h1 = 28 + Math.floor(Math.sin(x * 0.05) * 6);
          px(x, wy + wh - h1, 2, h1, farTone);
        }
        // Garden trees & hedgerow
        const bushes = [72, 86, 168, 182];
        bushes.forEach((bx, idx) => {
          const by = 84 + (idx % 2) * 6;
          px(bx - 6, by, 14, 42, nearTone);
          px(bx - 4, by - 4, 10, 6, nearTone);
        });
        // Glasshouse silhouette (center-left of window)
        const gx = 92;
        const gy = 76;
        const glassGlow = sky === 'day' ? '#7AA19C' : '#D99E4E';
        const glassSoft = sky === 'day' ? '#95BAB4' : '#F2C777';
        const frameCol = '#1D2421';
        // Warm lantern radiance around conservatory at night/sunset
        if (sky !== 'day') {
          ctx.fillStyle = 'rgba(234, 170, 78, 0.16)';
          ctx.beginPath();
          ctx.arc(gx + 34, gy + 26, 36, 0, Math.PI * 2);
          ctx.fill();
        }
        // Side glass wings
        px(gx, gy + 16, 68, 28, glassGlow);
        px(gx + 4, gy + 12, 60, 6, glassSoft);
        // Central Victorian arched dome
        px(gx + 18, gy + 4, 32, 14, glassSoft);
        px(gx + 22, gy, 24, 5, glassGlow);
        px(gx + 28, gy - 3, 12, 3, frameCol);
        px(gx + 33, gy - 7, 2, 4, frameCol);
        // Inner tropical leaf silhouettes inside glass
        px(gx + 8, gy + 26, 8, 16, '#2E4537');
        px(gx + 26, gy + 20, 14, 22, '#2B4033');
        px(gx + 48, gy + 25, 10, 17, '#2E4537');
        // Crisp iron mullions
        for (let mx = gx; mx <= gx + 68; mx += 8) {
          px(mx, gy + 14, 1, 30, frameCol);
        }
        px(gx, gy + 14, 68, 2, frameCol);
        px(gx, gy + 26, 68, 1, frameCol);
        px(gx + 18, gy + 4, 32, 1, frameCol);
        px(gx + 18, gy + 4, 1, 40, frameCol);
        px(gx + 49, gy + 4, 1, 40, frameCol);
        px(gx + 34, gy, 1, 44, frameCol);
      }

      // Rain overlay works over ALL 6 window views
      if (raining) {
        raindrops.forEach((r) => {
          r.y += r.speed;
          r.x -= 0.4;
          if (r.y > wy + wh - 2) {
            r.y = wy + 1;
            r.x = wx + 4 + Math.random() * (ww - 8);
          }
          if (r.x < wx) r.x = wx + ww - 2;
          px(r.x, r.y, 1, 4, 'rgba(186, 212, 226, 0.45)');
        });
      }

      // Distant flying raven silhouette during expeditions
      if (stateRef.current.expedition) {
        const fx = wx + 22 + Math.sin(t * 0.03) * 42 + 32;
        const fy = 44 + Math.cos(t * 0.05) * 8;
        const flap = Math.floor(t / 9) % 2 === 0;
        px(fx, fy, 6, 2, '#10121A');
        if (flap) {
          px(fx - 3, fy - 3, 4, 2, '#10121A');
          px(fx + 5, fy - 3, 4, 2, '#10121A');
        } else {
          px(fx - 3, fy + 1, 4, 2, '#10121A');
          px(fx + 5, fy + 1, 4, 2, '#10121A');
        }
      }

      ctx.restore();
    };

    // ==================== ATTIC INTERIOR & ALL 10 ROOM DECOR ITEMS ====================
    const drawAtticInterior = (t: number) => {
      const s = stateRef.current;
      const room = s.equippedRoom;

      px(0, 0, 66, H, '#1D1714');
      px(196, 0, W - 196, H, '#1D1714');
      px(66, 0, 130, 14, '#1A1411');

      for (let x = 10; x < 66; x += 13) px(x, 0, 1, 128, '#140F0C');
      for (let x = 206; x < W; x += 13) px(x, 0, 1, 128, '#140F0C');

      px(66, 14, 14, 5, '#1D1714');
      px(66, 19, 8, 5, '#1D1714');
      px(66, 24, 4, 5, '#1D1714');
      px(182, 14, 14, 5, '#1D1714');
      px(188, 19, 8, 5, '#1D1714');
      px(192, 24, 4, 5, '#1D1714');

      px(63, 12, 4, 114, '#2E231D');
      px(194, 12, 4, 114, '#2E231D');
      px(63, 11, 135, 4, '#2E231D');
      px(130, 14, 2, 112, 'rgba(46, 35, 29, 0.72)');
      px(66, 64, 130, 2, 'rgba(46, 35, 29, 0.72)');

      px(0, 0, W, 7, '#130E0C');
      px(0, 7, W, 2, '#2D221C');

      // === DECOR: Wall Pendulum Clock (upper-left attic wall above shelves) ===
      if (room.includes('wall_clock')) {
        const cx = 24;
        const cy = 12;
        px(cx, cy, 16, 20, '#4A3121');
        px(cx + 2, cy - 2, 12, 3, '#5E3F2B');
        px(cx + 1, cy + 1, 14, 18, '#362317');
        // Cream clock face
        px(cx + 3, cy + 3, 10, 9, '#E8DCC6');
        px(cx + 4, cy + 2, 8, 11, '#E8DCC6');
        // Clock hands
        px(cx + 7, cy + 4, 1, 4, '#1C1612');
        px(cx + 7, cy + 7, 3, 1, '#1C1612');
        // Swinging brass pendulum
        const swing = Math.round(Math.sin(t * 0.14) * 2.5);
        px(cx + 7 + swing, cy + 14, 1, 6, '#B88A40');
        px(cx + 6 + swing, cy + 20, 3, 3, '#E8B854');
      }

      // === DECOR: Warm Fairy Garland along top window frame ===
      if (room.includes('warm_garland')) {
        // Curved wire draped across the top of the window
        for (let x = 65; x <= 194; x += 2) {
          const seg = ((x - 65) % 44) / 44;
          const sag = Math.round(Math.sin(seg * Math.PI) * 6);
          px(x, 14 + sag, 2, 1, '#3D3027');
        }
        const bulbXs = [72, 84, 96, 109, 122, 136, 150, 164, 177, 189];
        bulbXs.forEach((bx, i) => {
          const seg = ((bx - 65) % 44) / 44;
          const sag = Math.round(Math.sin(seg * Math.PI) * 6);
          const by = 15 + sag;
          const pulse = 0.65 + Math.sin(t * 0.1 + i * 0.9) * 0.35;
          ctx.fillStyle = `rgba(246, 202, 112, ${0.22 * pulse})`;
          ctx.beginPath();
          ctx.arc(bx + 1, by + 1, 4.5, 0, Math.PI * 2);
          ctx.fill();
          px(bx, by, 2, 2, pulse > 0.78 ? '#FFF2C6' : '#E8B254');
        });
      }

      // === DECOR: Dreamcatcher swaying softly in upper-left window corner ===
      if (room.includes('dreamcatcher')) {
        const sway = Math.sin(t * 0.055) * 1.6;
        const dx = 78;
        const dy = 27;
        // Suspension cord
        px(dx, 14, 1, 8, '#7A634E');
        // Woven wooden hoop
        ctx.strokeStyle = '#9E7854';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(dx + sway * 0.3, dy, 5.5, 0, Math.PI * 2);
        ctx.stroke();
        // Delicate web cross
        px(dx - 3 + sway * 0.3, dy, 6, 1, 'rgba(232, 218, 198, 0.55)');
        px(dx + sway * 0.3, dy - 3, 1, 6, 'rgba(232, 218, 198, 0.55)');
        px(dx - 0.5 + sway * 0.3, dy - 0.5, 2, 2, '#D99B43');
        // Three hanging feathers swaying slightly more
        px(dx - 4 + sway * 0.7, dy + 6, 1, 7, '#A6896E');
        px(dx - 5 + sway * 0.9, dy + 12, 2, 4, '#CFC2B0');
        px(dx + sway * 0.8, dy + 6, 1, 10, '#A6896E');
        px(dx - 1 + sway, dy + 15, 2, 5, '#E3D5C1');
        px(dx + 4 + sway * 0.7, dy + 6, 1, 7, '#A6896E');
        px(dx + 3 + sway * 0.9, dy + 12, 2, 4, '#8A9CA8');
      }

      // === DECOR: Stained-Glass Moon Suncatcher in upper-right window pane ===
      if (room.includes('stained_glass_sun')) {
        const sx = 181;
        const sy = 29;
        const sway = Math.sin(t * 0.045 + 1.2) * 1.1;
        px(sx, 14, 1, 9, '#8E7B64');
        // Golden diamond & teal crescent leaded glass
        px(sx - 3 + sway * 0.3, sy - 3, 7, 7, '#2A221C');
        px(sx - 2 + sway * 0.3, sy - 2, 5, 5, '#4A9E9C');
        px(sx - 1 + sway * 0.3, sy - 1, 3, 3, '#EBB64C');
        // Hanging prism drop
        px(sx + sway * 0.5, sy + 4, 1, 4, '#C99E54');
        px(sx - 1 + sway * 0.6, sy + 8, 3, 4, '#D9825B');
        px(sx + sway * 0.6, sy + 9, 1, 2, '#FFF1C2');
        // Soft dancing rainbow prism fleck on right attic wall
        const fleckAlpha = 0.14 + Math.sin(t * 0.07) * 0.06;
        px(206 + sway * 2, 42, 4, 2, `rgba(118, 212, 206, ${fleckAlpha})`);
        px(210 + sway * 2, 44, 3, 2, `rgba(246, 198, 104, ${fleckAlpha})`);
      }

      // === DECOR: Dried Herb Bundles hanging on right wall beside window ===
      if (room.includes('dried_herbs_bundle')) {
        // Small wooden wall rack peg bar
        px(202, 20, 32, 3, '#4A3426');
        px(204, 23, 28, 1, '#261A12');
        // Bundle 1: Lavender
        const hx1 = 207;
        px(hx1 + 2, 23, 2, 6, '#6E6248');
        px(hx1 + 1, 28, 4, 2, '#B89362'); // twine tie
        px(hx1, 30, 6, 12, '#4E5742');
        px(hx1 - 1, 34, 3, 8, '#8E6FA8');
        px(hx1 + 3, 36, 3, 9, '#A788C2');
        px(hx1 + 1, 41, 3, 5, '#785B91');
        // Bundle 2: Golden Yarrow & Sage
        const hx2 = 221;
        px(hx2 + 2, 23, 2, 7, '#6E6248');
        px(hx2 + 1, 29, 4, 2, '#B89362');
        px(hx2, 31, 6, 14, '#526348');
        px(hx2 + 1, 34, 4, 9, '#6C805E');
        px(hx2, 42, 3, 4, '#E0BC67');
        px(hx2 + 4, 40, 3, 4, '#E0BC67');
        px(hx2 + 2, 45, 3, 3, '#CFA448');
      }

      // Left wooden trophy shelves
      px(6, 52, 52, 5, '#3E2D22');
      px(6, 57, 52, 2, '#241913');
      px(12, 59, 4, 6, '#2E2119');
      px(48, 59, 4, 6, '#2E2119');

      px(6, 90, 52, 5, '#3E2D22');
      px(6, 95, 52, 2, '#241913');
      px(12, 97, 4, 5, '#2E2119');
      px(48, 97, 4, 5, '#2E2119');

      const shelfIds = s.shelfOrder.slice(0, 6);
      shelfIds.forEach((tid, idx) => {
        const trinket = TRINKET_MAP[tid];
        if (!trinket) return;
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        const bx = 9 + col * 16;
        const by = row === 0 ? 40 : 78;
        drawBitmap(ctx, trinket.sprite, trinket.palette, bx, by, 1);
      });

      // Deep attic windowsill
      px(0, 126, W, 5, '#4A3629');
      px(0, 131, W, 2, '#36271E');
      px(0, 133, W, 47, '#261B15');
      px(14, 140, 64, 1, '#31231B');
      px(110, 146, 82, 1, '#31231B');
      px(28, 158, 94, 1, '#1D140F');
      px(148, 166, 72, 1, '#1D140F');

      // === DECOR: Cozy Plaid Rug under the nest (drawn BEFORE nest & raven!) ===
      if (room.includes('cozy_rug')) {
        const rx = 46;
        const ry = 148;
        const rw = 132;
        const rh = 20;
        // Shadow
        px(rx + 2, ry + rh, rw - 4, 2, 'rgba(10, 6, 4, 0.5)');
        // Main burgundy-rust woven blanket
        px(rx, ry, rw, rh, '#6B2D32');
        px(rx + 2, ry + 1, rw - 4, rh - 2, '#82383D');
        // Plaid stripes
        px(rx + 2, ry + 4, rw - 4, 2, '#3C4B42');
        px(rx + 2, ry + 13, rw - 4, 2, '#3C4B42');
        px(rx + 2, ry + 9, rw - 4, 1, '#D4B075');
        for (let vx = rx + 12; vx < rx + rw - 8; vx += 18) {
          px(vx, ry + 1, 2, rh - 2, '#3C4B42');
          px(vx + 5, ry + 1, 1, rh - 2, 'rgba(212, 176, 117, 0.55)');
        }
        // Cream woven tassels on left & right edges
        for (let ty = ry + 1; ty < ry + rh; ty += 3) {
          px(rx - 3, ty, 3, 2, '#D9C7A8');
          px(rx + rw, ty, 3, 2, '#D9C7A8');
        }
      }

      // === DECOR: Old Books ===
      if (room.includes('old_books')) {
        px(194, 136, 40, 9, '#5E2D2F');
        px(197, 139, 32, 1, '#C99E54');
        px(197, 142, 26, 1, '#3F1D1E');
        px(194, 145, 40, 2, '#3A191B');

        px(198, 128, 34, 8, '#374D3D');
        px(201, 131, 26, 1, '#D6C49C');
        px(198, 136, 34, 1, '#243328');

        px(202, 121, 28, 7, '#6E4E36');
        px(205, 124, 20, 1, '#E3CA9E');
      }

      // === DECOR: Candles ===
      if (room.includes('candles')) {
        const flicker = Math.sin(t * 0.22) > 0 ? 1 : 0;
        const glowAlpha = 0.12 + Math.sin(t * 0.14) * 0.025;

        ctx.fillStyle = `rgba(234, 170, 78, ${glowAlpha})`;
        ctx.beginPath();
        ctx.arc(36, 124, 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(234, 170, 78, ${glowAlpha * 0.7})`;
        ctx.beginPath();
        ctx.arc(212, 112, 28, 0, Math.PI * 2);
        ctx.fill();

        px(20, 145, 30, 4, '#7D5E34');
        px(22, 144, 26, 1, '#A8824B');
        px(24, 127, 8, 17, '#DFD2BC');
        px(25, 127, 3, 16, '#F4EAD7');
        px(27, 129, 2, 4, '#EFE2CC');
        px(35, 133, 8, 11, '#D4C3A8');
        px(36, 133, 3, 10, '#EFE2CC');
        px(27, 121 - flicker, 2, 5 + flicker, '#E89B38');
        px(27, 123, 2, 3, '#FFF3C4');
        px(38, 128 - flicker, 2, 4 + flicker, '#E89B38');
        px(38, 129, 2, 2, '#FFF3C4');

        // Right sill candle only when mate is not standing right on top of it
        if (!(s.currentRaven.stage === 'adult' && s.currentRaven.mateVisiting)) {
          const rcY = room.includes('old_books') ? 109 : 129;
          px(210, rcY, 7, 12, '#DFD2BC');
          px(211, rcY, 2, 11, '#F4EAD7');
          px(212, rcY - 5 - flicker, 2, 4 + flicker, '#E89B38');
          px(213, rcY - 3, 1, 2, '#FFF3C4');
        }
      }
    };

    // Foreground windowsill decor drawn AFTER nest & raven so they sit naturally at the sill edge
    const drawForegroundDecor = (t: number) => {
      const room = stateRef.current.equippedRoom;

      // === DECOR: Steaming Cup of Herbal Tea (front-left sill) ===
      if (room.includes('hot_tea_cup')) {
        const tx = 7;
        const ty = 156;
        // Saucer
        px(tx - 1, ty + 10, 17, 3, '#695A4E');
        px(tx + 1, ty + 10, 13, 1, '#A39281');
        // Mug handle
        px(tx + 13, ty + 2, 3, 6, '#996144');
        px(tx + 13, ty + 3, 2, 4, '#261B15');
        // Ceramic mug body
        px(tx + 1, ty, 12, 10, '#7D4B33');
        px(tx + 2, ty + 1, 10, 8, '#A66A4A');
        px(tx + 3, ty + 2, 3, 6, '#C48562');
        // Warm tea surface inside rim
        px(tx + 2, ty, 10, 2, '#4A2B18');
        px(tx + 3, ty, 6, 1, '#8C582B');
        // Rising gentle translucent pixel steam wisps
        for (let i = 0; i < 3; i++) {
          const phase = ((t * 0.25 + i * 7) % 18);
          const sy = ty - 2 - phase;
          const sx = tx + 4 + i * 3 + Math.sin(t * 0.12 + i * 2) * 1.5;
          const alpha = Math.max(0, 0.55 * (1 - phase / 18));
          px(sx, sy, 2, 2, `rgba(239, 229, 213, ${alpha.toFixed(2)})`);
        }
      }

      // === DECOR: Antique Brass Spyglass on tiny tripod (front-right sill) ===
      if (room.includes('brass_spyglass')) {
        const bx = 204;
        const by = 154;
        // Little wooden tripod legs
        px(bx + 10, by + 6, 2, 10, '#4A3121');
        px(bx + 7, by + 11, 2, 6, '#5C3D28');
        px(bx + 13, by + 11, 2, 6, '#5C3D28');
        px(bx + 9, by + 6, 4, 2, '#9E7334');
        // Angled gleaming brass telescope barrel pointing up-left toward window
        px(bx, by, 7, 4, '#8F6326');
        px(bx + 1, by + 1, 5, 2, '#D9A74A');
        px(bx + 6, by + 2, 10, 4, '#B07D32');
        px(bx + 7, by + 3, 8, 2, '#E8C068');
        px(bx + 15, by + 4, 10, 5, '#8F6326');
        px(bx + 16, by + 5, 8, 3, '#CFA046');
        px(bx + 24, by + 5, 3, 4, '#593D1A');
        // Glass lens highlight
        px(bx, by + 1, 1, 2, '#BFE6F2');
      }

      // === AUTONOMOUS FOLDED PARCHMENT NOTE ON LEFT WINDOWSILL ===
      const note = stateRef.current.pendingNote;
      if (note && !focusModeRef.current) {
        const nx = 32;
        const ny = 158;
        const featherMeta = FEATHER_SHEEN_META[note.featherSheen] ?? FEATHER_SHEEN_META['classic-black'];
        const shimmer = 0.5 + 0.5 * Math.sin(t * 0.14);

        // Soft warm shimmer halo inviting a gentle tap
        ctx.fillStyle = `rgba(232, 184, 84, ${(0.12 + shimmer * 0.16).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(nx + 8, ny + 5, 11.5, 0, Math.PI * 2);
        ctx.fill();

        // Ground shadow
        px(nx + 1, ny + 10, 15, 2, 'rgba(10, 6, 4, 0.55)');
        // Dark pixel outline
        px(nx, ny, 16, 10, '#1B140E');
        // Aged parchment body
        px(nx + 1, ny + 1, 14, 8, '#E6D6B8');
        px(nx + 1, ny + 1, 14, 2, '#F4E9D2');
        px(nx + 1, ny + 8, 14, 1, '#C7B28E');
        // Folded letter flap crease
        px(nx + 2, ny + 2, 2, 1, '#BA9F77');
        px(nx + 4, ny + 3, 2, 1, '#BA9F77');
        px(nx + 6, ny + 4, 4, 1, '#BA9F77');
        px(nx + 10, ny + 3, 2, 1, '#BA9F77');
        px(nx + 12, ny + 2, 2, 1, '#BA9F77');
        // Subtle handwritten ink dashes
        px(nx + 3, ny + 6, 4, 1, '#7D6850');
        px(nx + 9, ny + 6, 3, 1, '#7D6850');
        // Tiny raven feather holding the corner of the note
        px(nx + 11, ny - 1, 5, 2, featherMeta.dark);
        px(nx + 10, ny, 5, 2, featherMeta.base);
        px(nx + 12, ny - 1, 3, 1, featherMeta.sheen);
        px(nx + 9, ny + 2, 2, 1, '#EFE5D5'); // quill tip

        // Delicate 2-frame amber glint above the note
        if (shimmer > 0.6) {
          px(nx + 6, ny - 4, 1, 3, '#FFF2C6');
          px(nx + 5, ny - 3, 3, 1, '#F2C96B');
        }
      }
    };

    const drawNest = () => {
      const s = stateRef.current;
      const spec = STAGE_RENDER_SPECS[s.currentRaven.stage];
      const mat = s.equippedNest;

      // Grounded shadow + cohesive outer twig foundation for egg & hatchling built-in nest
      if (spec.hasBuiltInNest && !s.expedition) {
        ctx.fillStyle = 'rgba(8, 5, 3, 0.56)';
        ctx.beginPath();
        ctx.ellipse(110, 160, 42, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle dark-outlined protruding twigs blending the sprite's nest base organically onto the wooden sill
        px(68, 152, 8, 2, '#1E140E');
        px(69, 152, 6, 1, '#5B3F29');
        px(66, 155, 7, 2, '#2B1D13');
        px(70, 156, 8, 2, '#6E4E33');

        px(144, 152, 8, 2, '#1E140E');
        px(145, 152, 6, 1, '#5B3F29');
        px(147, 155, 7, 2, '#2B1D13');
        px(142, 156, 8, 2, '#6E4E33');

        px(82, 159, 56, 3, '#21160F');
        px(86, 158, 18, 2, '#4A3321');
        px(110, 159, 20, 2, '#593E29');
        return;
      }

      // Cohesive dark-outlined woven pixel-art twig bowl for fledgling, young, and adult
      const cx = s.currentRaven.stage === 'adult' && s.currentRaven.mateVisiting ? 104 : 108;
      const ny = 138;

      // Contact shadow on the wooden sill
      ctx.fillStyle = 'rgba(8, 5, 3, 0.56)';
      ctx.beginPath();
      ctx.ellipse(cx, ny + 18, 44, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dark outer silhouette of curved twig bowl
      px(cx - 34, ny + 3, 68, 12, '#1A110B');
      px(cx - 38, ny + 6, 76, 8, '#1A110B');
      px(cx - 28, ny + 14, 56, 5, '#1A110B');
      px(cx - 20, ny + 18, 40, 2, '#1A110B');

      // Deep shaded nest hollow (behind bird talons)
      px(cx - 31, ny + 4, 62, 6, '#2B1D14');
      px(cx - 26, ny + 3, 52, 4, '#362419');

      // Woven exterior twig layers (stepped organic basket body)
      px(cx - 36, ny + 7, 72, 6, '#3D291B');
      px(cx - 32, ny + 9, 64, 6, '#4D3523');
      px(cx - 25, ny + 14, 50, 4, '#362418');
      px(cx - 17, ny + 17, 34, 2, '#291B12');

      // Hand-woven diagonal & criss-cross pixel twigs matching the egg/hatchling art style
      const twigs: [number, number, number, number, string][] = [
        // Left protruding twig ends
        [cx - 41, ny + 7, 7, 2, '#1E140E'],
        [cx - 40, ny + 7, 6, 1, '#6E4E34'],
        [cx - 39, ny + 11, 8, 2, '#573C27'],
        [cx - 34, ny + 14, 10, 2, '#452F1E'],
        // Right protruding twig ends
        [cx + 34, ny + 7, 7, 2, '#1E140E'],
        [cx + 34, ny + 7, 6, 1, '#6E4E34'],
        [cx + 31, ny + 11, 8, 2, '#573C27'],
        [cx + 24, ny + 14, 10, 2, '#452F1E'],
        // Interwoven middle strands & highlights
        [cx - 30, ny + 8, 14, 2, '#6A4C33'],
        [cx - 24, ny + 10, 16, 2, '#332216'],
        [cx - 12, ny + 9, 18, 2, '#78573B'],
        [cx + 8, ny + 8, 16, 2, '#6A4C33'],
        [cx + 18, ny + 10, 14, 2, '#7D5B3E'],
        [cx - 22, ny + 13, 18, 2, '#61442D'],
        [cx - 2, ny + 12, 16, 2, '#382518'],
        [cx + 6, ny + 14, 18, 2, '#6D4E34'],
        [cx - 12, ny + 15, 22, 2, '#593E29'],
        [cx - 16, ny + 16, 10, 1, '#856243'],
        [cx + 4, ny + 16, 12, 1, '#856243'],
        [cx - 28, ny + 9, 5, 1, '#8C6847'],
        [cx - 6, ny + 9, 8, 1, '#8C6847'],
        [cx + 14, ny + 12, 7, 1, '#856243'],
      ];
      for (const [tx, ty, tw, th, tc] of twigs) {
        px(tx, ty, tw, th, tc);
      }

      // Soft inner lining material nestled cleanly inside the curved rim
      if (mat === 'twigs') {
        px(cx - 28, ny + 5, 56, 3, '#5C412C');
        px(cx - 22, ny + 6, 44, 2, '#3E2B1D');
        px(cx - 18, ny + 5, 12, 1, '#7D5C40');
        px(cx + 6, ny + 5, 11, 1, '#7D5C40');
      } else if (mat === 'moss') {
        // Soft lumpy forest moss tucked along the curved rim and sides
        px(cx - 32, ny + 4, 64, 5, '#354F32');
        px(cx - 27, ny + 3, 54, 4, '#4B6E46');
        px(cx - 22, ny + 5, 44, 3, '#2D422B');
        px(cx - 35, ny + 7, 10, 4, '#466641');
        px(cx - 33, ny + 6, 6, 2, '#648A5D');
        px(cx + 25, ny + 7, 10, 4, '#466641');
        px(cx + 27, ny + 6, 6, 2, '#648A5D');
        px(cx - 10, ny + 3, 14, 2, '#688F60');
        px(cx + 10, ny + 4, 9, 2, '#5F8558');
        px(cx - 18, ny + 12, 7, 2, '#4B6E46');
        px(cx + 14, ny + 13, 6, 2, '#4B6E46');
      } else if (mat === 'dried_herbs') {
        // Fragrant dried sage stalks with tiny lavender buds and chamomile blossoms
        px(cx - 30, ny + 4, 60, 5, '#594D35');
        px(cx - 24, ny + 5, 48, 3, '#3F3625');
        px(cx - 33, ny + 6, 5, 2, '#8F71AB');
        px(cx - 29, ny + 4, 4, 2, '#B092CC');
        px(cx - 18, ny + 3, 3, 2, '#EDD285');
        px(cx + 15, ny + 3, 3, 2, '#EDD285');
        px(cx + 25, ny + 5, 5, 2, '#8F71AB');
        px(cx + 28, ny + 7, 4, 2, '#B092CC');
        px(cx - 6, ny + 12, 4, 2, '#9E7EBA');
        px(cx + 12, ny + 13, 3, 2, '#EDD285');
      } else if (mat === 'velvet') {
        // Plush burgundy velvet lining with a gentle sculpted fold over the front rim
        px(cx - 31, ny + 4, 62, 5, '#541923');
        px(cx - 26, ny + 3, 52, 4, '#7E2837');
        px(cx - 20, ny + 5, 40, 3, '#42121B');
        // Draped soft velvet fold with gold stitching
        px(cx - 11, ny + 9, 22, 6, '#4A141E');
        px(cx - 9, ny + 9, 18, 5, '#822938');
        px(cx - 7, ny + 10, 14, 3, '#9E3748');
        px(cx - 5, ny + 14, 10, 1, '#C99E54');
      }
    };

    const drawBuiltInNestDecor = (bx: number, by: number, bw: number, bh: number) => {
      const mat = stateRef.current.equippedNest;
      if (mat === 'twigs') return;

      const rimY = by + bh * 0.72;
      if (mat === 'moss') {
        // Organic curved moss tufts tucked gently into the twig weave
        px(bx + 11, rimY + 2, 7, 3, '#3A5436');
        px(bx + 12, rimY + 1, 5, 2, '#62875A');
        px(bx + bw - 19, rimY + 2, 8, 3, '#3A5436');
        px(bx + bw - 18, rimY + 1, 5, 2, '#62875A');
        px(bx + bw * 0.44, rimY + 8, 9, 3, '#3E5B3A');
        px(bx + bw * 0.46, rimY + 7, 5, 2, '#5F8558');
      } else if (mat === 'dried_herbs') {
        // Tiny woven lavender tips and golden chamomile dots
        px(bx + 12, rimY + 2, 4, 2, '#8F71AB');
        px(bx + 15, rimY + 1, 3, 2, '#B394CF');
        px(bx + bw - 18, rimY + 1, 4, 2, '#8F71AB');
        px(bx + bw - 21, rimY + 4, 2, 2, '#EDD285');
        px(bx + bw * 0.37, rimY + 8, 2, 2, '#EDD285');
        px(bx + bw * 0.56, rimY + 7, 4, 2, '#B394CF');
      } else if (mat === 'velvet') {
        // Sculpted draped burgundy velvet corner tucked into the front rim (no flat box)
        const vx = bx + bw * 0.38;
        const vy = rimY + 4;
        px(vx, vy, 20, 4, '#4A141E');
        px(vx + 2, vy + 4, 16, 3, '#4A141E');
        px(vx + 5, vy + 7, 10, 2, '#4A141E');
        px(vx + 1, vy + 1, 18, 3, '#822938');
        px(vx + 3, vy + 4, 14, 2, '#9C3647');
        px(vx + 6, vy + 6, 8, 1, '#C99E54');
      }
    };

    const drawMess = () => {
      const count = stateRef.current.currentRaven.messCount;
      const positions = [
        [48, 154],
        [170, 152],
        [58, 165],
      ];
      for (let i = 0; i < count; i++) {
        const [mx, my] = positions[i];
        px(mx, my, 8, 4, '#9E9686');
        px(mx + 2, my - 2, 4, 3, '#C7BFB0');
        px(mx + 3, my + 1, 3, 2, '#595349');
      }
    };

    const drawBathBasin = () => {
      px(74, 134, 76, 16, '#566A75');
      px(78, 131, 68, 5, '#8DA8B8');
      px(82, 134, 60, 6, '#6DA2BC');
      px(88, 135, 18, 2, '#C7E6F2');
      px(116, 137, 14, 2, '#C7E6F2');
    };

    const drawEyeOverlay = (
      ex: number,
      ey: number,
      r: number,
      eyeColor: keyof typeof EYE_COLOR_META,
      closed: boolean,
      grumpy: boolean,
      eyelidHex: string,
      facingRight: boolean
    ) => {
      const eyeMeta = EYE_COLOR_META[eyeColor];
      if (closed) {
        ctx.fillStyle = eyelidHex;
        ctx.beginPath();
        ctx.arc(ex, ey, r + 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0D0E14';
        ctx.fillRect(ex - r, ey + 0.3, r * 2, 1);
        ctx.fillStyle = '#9E9384';
        ctx.fillRect(ex - r + 0.5, ey - 0.5, r * 2 - 1, 0.8);
        return;
      }

      ctx.fillStyle = '#0B0D12';
      ctx.beginPath();
      ctx.arc(ex, ey, r + 0.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = eyeMeta.hex;
      ctx.beginPath();
      ctx.arc(ex, ey, r - 0.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0B0D12';
      ctx.beginPath();
      ctx.arc(ex + (facingRight ? 0.35 : -0.35), ey + 0.2, r * 0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = eyeMeta.highlight;
      ctx.fillRect(ex + (facingRight ? -0.9 : 0.1), ey - 1.1, 1.1, 1.1);

      if (grumpy) {
        ctx.fillStyle = eyelidHex;
        ctx.fillRect(ex - r - 0.8, ey - r - 0.5, (r + 0.8) * 2, r * 0.9);
      }
    };

    const drawRaven = (t: number) => {
      const s = stateRef.current;
      const raven = s.currentRaven;
      const mode = animModeRef.current;

      if (s.expedition) {
        ravenRectRef.current = null;
        return;
      }

      const stage = raven.stage;
      const spec = STAGE_RENDER_SPECS[stage];
      const featherMeta = FEATHER_SHEEN_META[raven.genetics.featherSheen];

      const isSleeping = raven.isSleeping && mode === 'idle' && stage !== 'egg';
      const isGrumpy = s.foragingTrip.active && stage !== 'egg';

      const spriteCanvas = getTintedSprite(
        stage,
        raven.genetics.featherSheen,
        spec.flipX
      );
      if (!spriteCanvas) return;

      const personality = raven.personality ?? 'homebody';
      const isCalmIdle = stage !== 'egg' && mode === 'idle' && !isSleeping && !isGrumpy;

      const breathSpeed = focusModeRef.current
        ? 0.06
        : personality === 'philosopher'
          ? 0.075
          : 0.11;
      const breathPhase = Math.sin(t * breathSpeed);
      const breathStretch = stage === 'egg' ? 0 : breathPhase * 0.016;
      const isRubbingEgg = stage === 'egg' && (mode === 'warming' || petDragRef.current.active);

      const wobbleX =
        stage === 'egg' && (isRubbingEgg || mode === 'lullaby')
          ? Math.sin(t * 0.48) * 2.2
          : stage === 'egg' && Math.sin(t * 0.04) > 0.94
            ? 1
            : 0;

      // Personality-driven subtle idle glance toward the window for Explorer
      const explorerGlanceX =
        isCalmIdle && !focusModeRef.current && personality === 'explorer' && t % 140 > 112 && t % 140 < 134
          ? 1.7
          : 0;

      // Zone-specific & polite refusal motion offsets
      const shakeX =
        stage !== 'egg' && mode === 'head_shake'
          ? Math.sin(t * 0.9) * 2.8
          : stage !== 'egg' && mode === 'pet_beak'
            ? Math.max(0, Math.sin(t * 0.95)) * 3.4
            : stage !== 'egg' && mode === 'pet_head'
              ? 1.2
              : explorerGlanceX;

      // Trickster hops playfully on the windowsill more often
      const tricksterIdleHop =
        isCalmIdle && !focusModeRef.current && personality === 'trickster' && t % 135 > 119
          ? -Math.abs(Math.sin((t % 135 - 119) * 0.42) * 4.4)
          : 0;

      const hopY =
        stage !== 'egg' && (mode === 'hopping' || mode === 'bathing')
          ? -Math.abs(Math.sin(t * 0.35) * 6)
          : stage !== 'egg' && mode === 'pet_tickle'
            ? -Math.abs(Math.sin(t * 0.65) * 5.8)
            : stage !== 'egg' && mode === 'pet_crown'
              ? -Math.abs(Math.sin(t * 0.5) * 3.2)
              : stage !== 'egg' && mode === 'pet_wing'
                ? 1.6
                : tricksterIdleHop !== 0
                  ? tricksterIdleHop
                  : stage === 'fledgling' && !focusModeRef.current && t % 190 > 176
                    ? -3.5
                    : 0;

      // Shift adult slightly left when wild mate visits so there is generous ~20px beak-to-beak space
      const baseAnchorX =
        stage === 'adult' && raven.mateVisiting ? 104 : 110;
      const anchorX = isGrumpy ? 92 : baseAnchorX;

      const bellyPuffX = stage !== 'egg' && mode === 'pet_belly' ? 1.075 : 1;
      const bellyPuffY = stage !== 'egg' && mode === 'pet_belly' ? 0.955 : 1;

      const drawW = spec.width * (1 - breathStretch * 0.45) * bellyPuffX;
      const drawH = spec.height * (1 + breathStretch) * bellyPuffY;
      const bx = anchorX + spec.offsetX + wobbleX + shakeX + (spec.width - drawW) * 0.5;
      const by = spec.footY - drawH + hopY;

      // Save exact logical bounds for accurate multi-zone petting hit-testing
      ravenRectRef.current = { x: bx, y: by, w: drawW, h: drawH, stage };

      if (stage === 'egg' && isRubbingEgg) {
        const haloPulse = 34 + Math.sin(t * 0.25) * 3;
        ctx.fillStyle = 'rgba(242, 190, 99, 0.24)';
        ctx.beginPath();
        ctx.arc(bx + drawW * 0.5, by + drawH * 0.46, haloPulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 232, 166, 0.16)';
        ctx.beginPath();
        ctx.arc(bx + drawW * 0.5, by + drawH * 0.46, haloPulse * 0.68, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(spriteCanvas, bx, by, drawW, drawH);

      if (spec.hasBuiltInNest) {
        drawBuiltInNestDecor(bx, by, drawW, drawH);
      }

      if (stage === 'egg') return;

      const homebodySquint = isCalmIdle && personality === 'homebody' && t % 125 > 88 && t % 125 < 118;
      const focusDoze = focusModeRef.current && mode === 'idle' && t % 110 > 46;
      const blink = (!isSleeping && t % 175 > 168) || homebodySquint || focusDoze;
      const closedEyes =
        isSleeping ||
        mode === 'petted' ||
        mode === 'pet_head' ||
        mode === 'pet_wing' ||
        mode === 'pet_belly' ||
        mode === 'brushing' ||
        blink;

      if (spec.eye) {
        const ex = bx + spec.eye.u * drawW;
        const ey = by + spec.eye.v * drawH;
        drawEyeOverlay(
          ex,
          ey,
          spec.eye.r,
          raven.genetics.eyeColor,
          closedEyes,
          isGrumpy,
          featherMeta.base,
          true
        );

        // Blissful soft throat fluff when head/neck is scratched
        if (mode === 'pet_head') {
          px(ex - 2, ey + 9, 4, 2, featherMeta.sheen);
          px(ex + 1, ey + 11, 3, 2, featherMeta.base);
        }

        // Surprise #2: cheeky popped-up crown feather tuft on top of head
        if (mode === 'pet_crown') {
          px(ex - 5, ey - 9, 2, 4, featherMeta.base);
          px(ex - 3, ey - 11, 2, 5, featherMeta.sheen);
          px(ex, ey - 9, 2, 3, featherMeta.base);
        }

        // Playful ruffled feathers when tickling feet/tail
        if (mode === 'pet_tickle') {
          px(bx + drawW * 0.34, by + drawH * 0.46, 3, 2, featherMeta.sheen);
          px(bx + drawW * 0.28, by + drawH * 0.54, 3, 2, featherMeta.base);
        }

        if (isGrumpy) {
          px(ex - 6, ey - 10, 2, 4, featherMeta.base);
          px(ex - 2, ey - 12, 2, 4, featherMeta.sheen);
        }

        if (isSleeping && t % 52 === 0) {
          particlesRef.current.push({
            x: ex + 6,
            y: by + 2,
            vx: 0.14,
            vy: -0.25,
            life: 0,
            maxLife: 48,
            kind: 'zzz',
            color: '#A99B88',
          });
        }

        // Subtle signature ambient particles for Musician & Collector personalities
        if (isCalmIdle && personality === 'musician' && t % 135 === 0) {
          particlesRef.current.push({
            x: ex + 8,
            y: by + 4,
            vx: 0.16,
            vy: -0.26,
            life: 0,
            maxLife: 44,
            kind: 'note',
            color: '#EBC882',
          });
        } else if (isCalmIdle && personality === 'collector' && t % 155 === 0) {
          particlesRef.current.push({
            x: bx + drawW * 0.58 + (Math.random() * 14 - 7),
            y: by + drawH * 0.28,
            vx: (Math.random() - 0.5) * 0.12,
            vy: -0.2,
            life: 0,
            maxLife: 34,
            kind: 'sparkle',
            color: '#F2C96B',
          });
        }
      }

      // === EQUIPPED ACCESSORIES (12 anatomically anchored pixel-art items) ===
      const acc = raven.equippedAccessories;

      // 1. Fluffy Crown Crest (matches raven's exact feather palette)
      if (acc.includes('fluffy_crest') && spec.crown) {
        const cx = bx + spec.crown.u * drawW;
        const cy = by + spec.crown.v * drawH;
        const tipCol = featherMeta.wingTip ?? featherMeta.sheen;
        // Back feather
        px(cx - 5, cy - 3, 2, 4, featherMeta.dark);
        px(cx - 4, cy - 4, 2, 4, featherMeta.base);
        px(cx - 4, cy - 4, 1, 2, tipCol);
        // Tall central jaunty feather
        px(cx - 2, cy - 6, 3, 6, featherMeta.dark);
        px(cx - 1, cy - 6, 2, 5, featherMeta.base);
        px(cx - 1, cy - 6, 1, 2, tipCol);
        // Front curled tuft
        px(cx + 1, cy - 4, 3, 4, featherMeta.dark);
        px(cx + 2, cy - 4, 2, 3, featherMeta.base);
        px(cx + 3, cy - 4, 1, 1, tipCol);
      }

      // 2. Dried Berry Wreath on crown
      if (acc.includes('berry_wreath') && spec.crown) {
        const cx = bx + spec.crown.u * drawW;
        const cy = by + spec.crown.v * drawH;
        // Curved dark-wood twig circlet
        px(cx - 7, cy + 1, 14, 2, '#2B1B12');
        px(cx - 5, cy, 10, 2, '#5A3E28');
        px(cx - 3, cy - 1, 6, 1, '#735136');
        // Tiny dried olive leaves
        px(cx - 6, cy, 2, 2, '#4A6644');
        px(cx - 1, cy - 1, 2, 2, '#62825A');
        px(cx + 4, cy, 2, 2, '#4A6644');
        // Dark-red dried rosehip berries with 1px sheen
        px(cx - 4, cy, 2, 2, '#992630');
        px(cx - 4, cy, 1, 1, '#E87A7A');
        px(cx + 1, cy - 1, 2, 2, '#AD2E39');
        px(cx + 1, cy - 1, 1, 1, '#F2A2A2');
        px(cx + 5, cy + 1, 2, 2, '#8A2029');
      }

      // 3. Jaunty Tilted Knitted Beret on crown
      if (acc.includes('knitted_beret') && spec.crown) {
        const cx = bx + spec.crown.u * drawW;
        const cy = by + spec.crown.v * drawH;
        // Ribbed headband hugging the head slightly tilted left
        px(cx - 8, cy + 1, 13, 2, '#14261E');
        px(cx - 7, cy + 1, 11, 1, '#264A3A');
        // Soft beret dome tilted slightly to the back-left
        px(cx - 10, cy - 2, 15, 3, '#14261E');
        px(cx - 9, cy - 4, 13, 4, '#214233');
        px(cx - 7, cy - 5, 9, 3, '#315E49');
        px(cx - 5, cy - 5, 5, 1, '#487D64');
        // Knit texture stitch accents
        px(cx - 7, cy - 2, 2, 1, '#3D7058');
        px(cx - 3, cy - 2, 2, 1, '#3D7058');
        px(cx + 1, cy - 2, 2, 1, '#3D7058');
        // Little knitted stem nib on top
        px(cx - 3, cy - 7, 2, 2, '#14261E');
        px(cx - 2, cy - 7, 1, 1, '#315E49');
      }

      // 4. Tiny Brass Monocle with delicate drooping gold chain
      if (acc.includes('tiny_monocle') && spec.eye) {
        const ex = bx + spec.eye.u * drawW;
        const ey = by + spec.eye.v * drawH;
        const mr = spec.eye.r + 1.5;
        // Subtle tinted lens sheen
        ctx.fillStyle = 'rgba(195, 228, 240, 0.18)';
        ctx.beginPath();
        ctx.arc(ex, ey, mr - 0.5, 0, Math.PI * 2);
        ctx.fill();
        // Fine antique brass rim
        ctx.strokeStyle = '#C9963B';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(ex, ey, mr, 0, Math.PI * 2);
        ctx.stroke();
        // Tiny top-left specular gleam
        px(ex - mr + 1, ey - mr + 1, 1, 1, '#FFF0B8');
        // Delicate 1px drooping gold chain down toward neck/collar
        px(ex - mr, ey + 2, 1, 2, '#B88430');
        px(ex - mr - 1, ey + 4, 1, 2, '#D9A74A');
        px(ex - mr - 1, ey + 6, 1, 2, '#B88430');
        px(ex - mr, ey + 8, 1, 2, '#D9A74A');
        px(ex - mr + 1, ey + 10, 1, 1, '#9E6E24');
      }

      // 5. Knitted Cranberry Scarf (curved around throat with tapered tail & tassels)
      if (acc.includes('knitted_scarf') && spec.scarf) {
        const sx = bx + spec.scarf.u * drawW;
        const sy = by + spec.scarf.v * drawH;
        const sw = Math.max(16, Math.round(spec.scarf.w * drawW));
        // Subtle curved neck wrap
        px(sx, sy, sw - 2, 4, '#471219');
        px(sx + 2, sy + 1, sw - 2, 4, '#471219');
        px(sx + 1, sy + 1, sw - 3, 3, '#9E2F3A');
        for (let i = 2; i < sw - 3; i += 3) {
          px(sx + i, sy + 1, 1, 2, '#CC525E');
        }
        // Tapered hanging scarf tail draped neatly down the front-left of throat
        const tailX = sx + Math.round(sw * 0.25);
        px(tailX, sy + 4, 5, 8, '#471219');
        px(tailX + 1, sy + 4, 3, 7, '#9E2F3A');
        px(tailX + 2, sy + 6, 1, 2, '#CC525E');
        px(tailX + 2, sy + 9, 1, 1, '#CC525E');
        // Delicate cream wool fringe
        px(tailX + 1, sy + 12, 1, 2, '#E8D5B2');
        px(tailX + 3, sy + 12, 1, 2, '#E8D5B2');
      }

      // 6. Antique Velvet Bowtie (Surprise #1 - nestled neatly below throat)
      if (acc.includes('antique_bowtie') && spec.scarf) {
        const tx = bx + (spec.scarf.u + spec.scarf.w * 0.82) * drawW;
        const ty = by + spec.scarf.v * drawH + (acc.includes('knitted_scarf') ? 4 : 1);
        // Dark plum-burgundy outline
        px(tx - 5, ty - 2, 4, 5, '#2E0C17');
        px(tx + 2, ty - 2, 4, 5, '#2E0C17');
        px(tx - 1, ty - 1, 3, 3, '#2E0C17');
        // Velvet left & right wings
        px(tx - 4, ty - 1, 3, 3, '#7D233D');
        px(tx - 4, ty - 1, 2, 1, '#AD3B5B');
        px(tx + 2, ty - 1, 3, 3, '#7D233D');
        px(tx + 3, ty - 1, 2, 1, '#AD3B5B');
        // Tiny gleaming brass center clasp
        px(tx - 1, ty - 1, 3, 3, '#B5822D');
        px(tx, ty, 1, 1, '#F5D68E');
      }

      // 7. Lavender Sprig tucked near neck / wing shoulder
      if (acc.includes('lavender_sprig') && spec.shoulder) {
        const lx = bx + spec.shoulder.u * drawW;
        const ly = by + spec.shoulder.v * drawH;
        // Slender sage-green stem tucked diagonally into the feathers
        px(lx - 4, ly + 4, 2, 1, '#3D573A');
        px(lx - 2, ly + 3, 2, 1, '#587A53');
        px(lx, ly + 2, 2, 1, '#6E9168');
        px(lx + 2, ly + 1, 2, 1, '#587A53');
        // Clustered fragrant purple lavender blossoms
        px(lx - 1, ly, 2, 2, '#7B599E');
        px(lx + 1, ly - 1, 2, 2, '#9C79C2');
        px(lx + 3, ly - 2, 2, 2, '#B695DB');
        px(lx + 4, ly - 3, 1, 1, '#D8C2F2');
        px(lx + 2, ly, 2, 1, '#7B599E');
      }

      // 8. Silver Crescent Moon Brooch on chest
      if (acc.includes('moon_brooch') && spec.chest) {
        const mx = bx + spec.chest.u * drawW - 1;
        const my = by + spec.chest.v * drawH + (acc.includes('knitted_scarf') ? 3 : 0);
        // Subtle dark backing for crisp contrast on all feather colors
        px(mx - 1, my - 1, 5, 6, '#1E232B');
        // Sculpted silver crescent moon
        px(mx, my - 1, 3, 1, '#B8C2D1');
        px(mx - 1, my, 2, 4, '#C9D3E0');
        px(mx, my + 4, 3, 1, '#B8C2D1');
        // Luminous inner highlight edge
        px(mx, my, 1, 3, '#EEF4FC');
        px(mx + 2, my - 1, 1, 1, '#EEF4FC');
        px(mx + 2, my + 4, 1, 1, '#EEF4FC');
      }

      // 9. Antique Brass Key Pendant on linen cord
      if (acc.includes('key_pendant') && spec.chest) {
        const kx =
          bx + spec.chest.u * drawW + (acc.includes('moon_brooch') ? 4 : -1);
        const ky = by + spec.chest.v * drawH + (acc.includes('knitted_scarf') ? 3 : 0);
        // Thin linen cord rising toward neck
        px(kx - 1, ky - 4, 1, 4, '#C4B395');
        px(kx + 2, ky - 4, 1, 4, '#C4B395');
        // Ornate skeleton key bow (dark outline + brass body + hollow center)
        px(kx - 1, ky, 4, 4, '#593B12');
        px(kx, ky + 1, 2, 2, '#E6B853');
        px(kx, ky + 1, 1, 1, '#261D17');
        // Key stem & bit teeth
        px(kx, ky + 4, 2, 5, '#B5812B');
        px(kx + 1, ky + 4, 1, 5, '#F0C96C');
        px(kx + 2, ky + 6, 2, 1, '#F7DF99');
        px(kx + 2, ky + 8, 2, 1, '#E6B853');
      }

      // 10. Firefly Lantern Charm (Surprise #2 - softly pulsing glass vial near wing shoulder)
      if (acc.includes('firefly_lantern_charm') && spec.shoulder) {
        const fx = bx + spec.shoulder.u * drawW + 3;
        const fy = by + spec.shoulder.v * drawH + 5;
        const glowPulse = 0.45 + 0.35 * Math.sin(t * 0.14);

        // Soft pulsing warm amber aura around the miniature glass vial
        ctx.fillStyle = `rgba(247, 198, 84, ${(0.22 * glowPulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(fx + 2, fy + 4, 6.5, 0, Math.PI * 2);
        ctx.fill();

        // Short hanging cord & brass cap
        px(fx + 1, fy - 2, 1, 2, '#9E7334');
        px(fx, fy, 4, 2, '#7A5420');
        px(fx + 1, fy, 2, 1, '#E0AF52');
        // Miniature glass vial silhouette
        px(fx, fy + 2, 4, 5, '#2A3A42');
        px(fx + 1, fy + 2, 2, 4, '#3B545E');
        px(fx, fy + 3, 1, 2, '#8EB4C2');
        // Pulsing firefly spark inside
        px(fx + 1, fy + 4, 2, 2, '#F2B644');
        if (glowPulse > 0.48) {
          px(fx + 2, fy + 4, 1, 1, '#FFF4C2');
        }
        // Brass base cap
        px(fx + 1, fy + 7, 2, 1, '#B88635');
      }

      // 11. Tiny Postal Leather Satchel slung neatly across the folded wing
      if (acc.includes('tiny_satchel') && spec.satchel) {
        const tx = bx + spec.satchel.u * drawW;
        const ty = by + spec.satchel.v * drawH;
        // Diagonal leather strap rising cleanly toward the shoulder/neck
        px(tx + 7, ty - 5, 2, 2, '#3D2314');
        px(tx + 8, ty - 5, 1, 2, '#7A4D2F');
        px(tx + 6, ty - 3, 2, 2, '#3D2314');
        px(tx + 7, ty - 3, 1, 2, '#7A4D2F');
        px(tx + 5, ty - 1, 2, 2, '#3D2314');
        // Compact rounded leather satchel with stitched flap & brass buckle
        px(tx, ty, 11, 8, '#331D10');
        px(tx + 1, ty + 1, 9, 6, '#6B4227');
        px(tx + 1, ty + 1, 9, 3, '#8F5B38');
        px(tx + 2, ty + 3, 7, 1, '#4D2E1B');
        px(tx + 5, ty + 3, 2, 2, '#E8B854');
        px(tx + 5, ty + 3, 1, 1, '#FAE19C');
      }

      // 12. Engraved Copper Ankle Ring (snug on front leg)
      if (acc.includes('copper_ring') && spec.ring) {
        const rx = bx + spec.ring.u * drawW;
        const ry = by + spec.ring.v * drawH;
        px(rx - 2, ry, 5, 2, '#4F2913');
        px(rx - 1, ry, 3, 2, '#CC7B41');
        px(rx, ry, 1, 1, '#F7CCA0');
      }
    };

    const drawWildMate = (t: number) => {
      const s = stateRef.current;
      if (s.currentRaven.stage !== 'adult' || !s.currentRaven.mateVisiting) return;

      const variation =
        MATE_VARIATION_MAP[s.currentRaven.mateVariationId] ??
        MATE_VARIATION_MAP.night_wind;

      const mateStage: LifeStage =
        variation.id === 'forest_wanderer' || variation.id === 'golden_scout'
          ? 'young'
          : 'adult';

      // 'young' natively faces left (flipX=false); 'adult' natively faces right (flipX=true to face left!)
      const flipForLeft = mateStage === 'adult';
      const mateSprite = getTintedSprite(mateStage, variation.featherSheen, flipForLeft);
      if (!mateSprite) return;

      const breathStretch = Math.sin(t * 0.1 + 1.4) * 0.014;
      const baseW = mateStage === 'young' ? 72 : 76;
      const baseH = mateStage === 'young' ? 70 : 71;
      const drawW = baseW * (1 - breathStretch * 0.4);
      const drawH = baseH * (1 + breathStretch);

      // Positioned well to the right (mx = 160) while player's adult beak ends at x = 138
      // -> guaranteed ~22px logical (44px real!) breathing gap between beaks!
      const mx = 160 + (baseW - drawW) * 0.5;
      const perchY = s.equippedRoom.includes('old_books') ? 131 : 136;
      const my = perchY - drawH;
      const blink = t % 210 > 204;

      ctx.fillStyle = 'rgba(9, 6, 4, 0.42)';
      ctx.beginPath();
      ctx.ellipse(mx + drawW * 0.44, perchY, 17, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(mateSprite, mx, my, drawW, drawH);

      // Subtle, organic visual accents per Wild Mate variation (no floating blocks/rectangles)
      if (variation.accentTrait === 'blossom') {
        const fx = mx + drawW * 0.34;
        const fy = my + drawH * 0.07;
        px(fx, fy, 3, 3, '#EFE5D5');
        px(fx - 1, fy + 1, 5, 1, '#EFE5D5');
        px(fx + 1, fy + 1, 1, 1, '#E8B854');
        px(fx + 3, fy + 2, 2, 1, '#6E8F6A');
      } else if (variation.accentTrait === 'crest') {
        const cx = mx + drawW * 0.28;
        const cy = my + drawH * 0.02;
        px(cx, cy, 3, 2, '#1A2438');
        px(cx + 1, cy - 1, 2, 2, '#3E5580');
      } else if (variation.accentTrait === 'violet_gleam') {
        const vx = mx + drawW * 0.50;
        const vy = my + drawH * 0.40;
        px(vx, vy, 3, 1, '#6B528A');
        px(vx + 3, vy + 3, 3, 1, '#584173');
      } else if (variation.accentTrait === 'frost_collar') {
        // Subtle 1px silver frost sparkle along folded wingtip (white neck rectangle removed!)
        const fx = mx + drawW * 0.62;
        const fy = my + drawH * 0.56;
        px(fx, fy, 2, 1, '#DCE3EE');
        px(fx + 3, fy + 3, 2, 1, '#E8EEF5');
      } else if (variation.accentTrait === 'copper_spark') {
        const gx = mx + drawW * 0.46;
        const gy = my + drawH * 0.40;
        px(gx, gy, 3, 2, '#B87F32');
        px(gx + 1, gy, 1, 1, '#F2CF7E');
      }

      const eyeU = mateStage === 'young' ? 0.287 : 0.231;
      const eyeV = mateStage === 'young' ? 0.117 : 0.085;
      const ex = mx + eyeU * drawW;
      const ey = my + eyeV * drawH;
      drawEyeOverlay(
        ex,
        ey,
        2.0,
        variation.eyeColor,
        blink,
        false,
        FEATHER_SHEEN_META[variation.featherSheen].base,
        false
      );

      if (s.currentRaven.mateAffection >= 80 && Math.floor(t / 35) % 2 === 0) {
        px(mx + 10, my - 5, 3, 3, '#D99B43');
        px(mx + 14, my - 5, 3, 3, '#D99B43');
        px(mx + 11, my - 2, 5, 3, '#D99B43');
        px(mx + 13, my + 1, 1, 2, '#D99B43');
      }
    };

    const drawDustAndParticles = (t: number) => {
      dustMotes.forEach((m) => {
        const dx = m.x + Math.sin(t * 0.015 + m.phase) * 6;
        const dy = m.y + Math.cos(t * 0.012 + m.phase) * 4;
        px(dx, dy, 1, 1, 'rgba(239, 229, 213, 0.24)');
      });

      const alive: Particle[] = [];
      for (const p of particlesRef.current) {
        p.life += 1;
        if (p.life < 0) {
          alive.push(p);
          continue;
        }
        if (p.life > p.maxLife) continue;
        p.x += p.vx;
        p.y += p.vy;
        if (p.kind === 'water' || p.kind === 'feather') {
          p.vy += p.kind === 'water' ? 0.07 : 0.025;
        }

        const alpha = 1 - p.life / p.maxLife;
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

        if (p.kind === 'heart') {
          px(p.x, p.y, 3, 3, p.color);
          px(p.x + 4, p.y, 3, 3, p.color);
          px(p.x + 1, p.y + 2, 5, 3, p.color);
          px(p.x + 3, p.y + 5, 1, 2, p.color);
        } else if (p.kind === 'water') {
          px(p.x, p.y, 3, 3, p.color);
        } else if (p.kind === 'sparkle' || p.kind === 'warmth') {
          px(p.x, p.y - 2, 2, 6, p.color);
          px(p.x - 2, p.y, 6, 2, p.color);
        } else if (p.kind === 'beak_spark') {
          px(p.x, p.y - 1, 1, 3, p.color);
          px(p.x - 1, p.y, 3, 1, p.color);
        } else if (p.kind === 'feather') {
          px(p.x, p.y, 4, 2, p.color);
          px(p.x + 1, p.y + 2, 3, 1, p.color);
        } else if (p.kind === 'note') {
          px(p.x, p.y + 4, 3, 3, p.color);
          px(p.x + 2, p.y, 1, 6, p.color);
          px(p.x + 3, p.y, 3, 2, p.color);
        } else if (p.kind === 'zzz') {
          px(p.x, p.y, 4, 1, p.color);
          px(p.x + 2, p.y + 1, 1, 1, p.color);
          px(p.x + 1, p.y + 2, 1, 1, p.color);
          px(p.x, p.y + 3, 4, 1, p.color);
        }

        ctx.globalAlpha = 1;
        alive.push(p);
      }
      particlesRef.current = alive;
    };

    const drawSpeechBubble = (now: number) => {
      const bubble = speechBubbleRef.current;
      const r = ravenRectRef.current;
      if (!bubble || !r || r.stage === 'egg' || stateRef.current.expedition) return;

      const DURATION = 2850;
      const elapsed = now - bubble.startedAt;
      if (elapsed > DURATION) {
        speechBubbleRef.current = null;
        return;
      }

      const fadeIn = Math.min(1, elapsed / 160);
      const fadeOut = elapsed > DURATION - 350 ? Math.max(0, (DURATION - elapsed) / 350) : 1;
      const alpha = Math.min(fadeIn, fadeOut);
      const popLift = Math.round((1 - fadeIn) * 4) + Math.round(Math.sin(elapsed * 0.004) * 1.2);

      // Render in native 480x360 pixel space so pixel borders AND Cyrillic text stay crisp
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = alpha;
      ctx.font = '600 13px "Inter", system-ui, -apple-system, sans-serif';

      const text = bubble.text;
      const metrics = ctx.measureText(text);
      const padX = 12;
      const bw = Math.min(260, Math.max(66, Math.ceil(metrics.width) + padX * 2));
      const bh = 28;

      const headCenterX = Math.round((r.x + r.w * 0.56) * CANVAS_SCALE);
      const headTopY = Math.round(r.y * CANVAS_SCALE);

      const bx = Math.max(12, Math.min(W * CANVAS_SCALE - bw - 12, Math.round(headCenterX - bw * 0.5)));
      const by = Math.max(10, headTopY - bh - 14 + popLift);
      const tailX = Math.max(bx + 12, Math.min(bx + bw - 16, headCenterX - 4));

      // Subtle warm drop shadow
      ctx.fillStyle = 'rgba(15, 11, 9, 0.42)';
      ctx.fillRect(bx + 4, by + 4, bw - 4, bh);

      // Outer stepped pixel border (#17120E)
      ctx.fillStyle = '#17120E';
      ctx.fillRect(bx + 2, by, bw - 4, bh);
      ctx.fillRect(bx, by + 2, bw, bh - 4);

      // Warm parchment fill (#F3EAD8)
      ctx.fillStyle = '#F3EAD8';
      ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);

      // Lower parchment bevel (#DFD2BC) + top bright rim (#FFF9EC)
      ctx.fillStyle = '#FFF9EC';
      ctx.fillRect(bx + 4, by + 2, bw - 8, 2);
      ctx.fillStyle = '#DFD2BC';
      ctx.fillRect(bx + 2, by + bh - 4, bw - 4, 2);

      // Stepped pixel speech tail pointing down toward raven's head
      ctx.fillStyle = '#17120E';
      ctx.fillRect(tailX - 2, by + bh - 2, 10, 4);
      ctx.fillRect(tailX, by + bh + 2, 6, 4);
      ctx.fillRect(tailX + 2, by + bh + 6, 4, 2);

      ctx.fillStyle = '#F3EAD8';
      ctx.fillRect(tailX, by + bh - 4, 6, 6);
      ctx.fillStyle = '#DFD2BC';
      ctx.fillRect(tailX + 2, by + bh + 2, 2, 4);

      // Crisp Ukrainian speech text
      ctx.fillStyle = '#1B1613';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, Math.round(bx + bw * 0.5), Math.round(by + bh * 0.5) + 0.5, bw - 14);
      ctx.restore();
    };

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      if (now - lastDraw < 50) return;
      lastDraw = now;
      frame += 1;

      const s = stateRef.current;
      const sky = resolveSkyPhase(s.settings.skyOverride);
      const raining = resolveRain(s.settings.rainOverride);
      const windowView = s.equippedWindowView ?? 'old_town';

      ctx.setTransform(CANVAS_SCALE, 0, 0, CANVAS_SCALE, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, W, H);

      drawSkyAndWindow(sky, raining, windowView, frame);
      drawAtticInterior(frame);
      drawWildMate(frame);
      drawNest();
      if (animModeRef.current === 'bathing') {
        drawBathBasin();
      }
      drawMess();
      drawRaven(frame);
      drawForegroundDecor(frame);
      drawDustAndParticles(frame);
      drawSpeechBubble(now);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const toLogicalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  const hitTestRaven = (x: number, y: number) => {
    const r = ravenRectRef.current;
    if (!r || stateRef.current.expedition) return null;
    const pad = 6;
    if (x < r.x - pad || x > r.x + r.w + pad || y < r.y - pad || y > r.y + r.h + pad) {
      return null;
    }
    const u = Math.max(0, Math.min(1, (x - r.x) / r.w));
    const v = Math.max(0, Math.min(1, (y - r.y) / r.h));
    const zone = detectPetZone(u, v, r.stage);
    return { zone, isEgg: r.stage === 'egg' };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pos = toLogicalCoords(e);
    if (!pos) return;
    const { x, y } = pos;

    // Autonomous folded parchment note hitbox on left windowsill
    if (
      !focusMode &&
      state.pendingNote &&
      onTapNote &&
      x >= 25 &&
      x <= 55 &&
      y >= 150 &&
      y <= 176
    ) {
      onTapNote();
      return;
    }

    // Visiting wild mate hitbox (right window ledge)
    if (
      !focusMode &&
      state.currentRaven.stage === 'adult' &&
      state.currentRaven.mateVisiting &&
      x >= 158 &&
      x <= 238 &&
      y >= 54 &&
      y <= 138
    ) {
      onTapMate();
      return;
    }

    // Mess spots hitbox
    if (!focusMode && state.currentRaven.messCount > 0) {
      const messHit =
        (x >= 42 && x <= 72 && y >= 146 && y <= 174) ||
        (x >= 162 && x <= 186 && y >= 144 && y <= 166);
      if (messHit) {
        onTapMess();
        return;
      }
    }

    // Multi-zone tactile petting / egg rubbing
    const hit = hitTestRaven(x, y);
    if (hit) {
      e.currentTarget.setPointerCapture(e.pointerId);
      const now = performance.now();
      petDragRef.current = {
        active: true,
        pointerId: e.pointerId,
        lastX: x,
        lastY: y,
        accumDist: 0,
        lastEmitAt: now,
        isEgg: hit.isEgg,
      };
      spawnZoneParticles(hit.zone, hit.isEgg, x, y);
      onPetZone(hit.zone, hit.isEgg);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = petDragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const pos = toLogicalCoords(e);
    if (!pos) return;

    const dx = pos.x - drag.lastX;
    const dy = pos.y - drag.lastY;
    const stepDist = Math.hypot(dx, dy);
    drag.lastX = pos.x;
    drag.lastY = pos.y;

    const hit = hitTestRaven(pos.x, pos.y);
    if (!hit) return;

    drag.accumDist += stepDist;
    const now = performance.now();
    // Smooth rub threshold (~24 logical px ≈ ~48 CSS px on mobile) + gentle cadence
    if (drag.accumDist >= 22 && now - drag.lastEmitAt >= 260) {
      drag.accumDist = 0;
      drag.lastEmitAt = now;
      spawnZoneParticles(hit.zone, hit.isEgg, pos.x, pos.y);
      onPetZone(hit.zone, hit.isEgg);
    }
  };

  const endPetDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (petDragRef.current.pointerId === e.pointerId) {
      petDragRef.current.active = false;
      petDragRef.current.pointerId = -1;
      petDragRef.current.accumDist = 0;
    }
  };

  const skyLabel: Record<SkyPhase, string> = {
    dawn: 'Світанок',
    day: 'День',
    sunset: 'Захід сонця',
    night: 'Зоряна ніч',
  };
  const currentSky = resolveSkyPhase(state.settings.skyOverride);
  const isRaining = resolveRain(state.settings.rainOverride);
  const moonInfo = getMoonPhaseInfo();
  const showMoonTag = currentSky === 'night' || currentSky === 'sunset' || moonInfo.isFullMoon;

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-[#ECDEC8]/12 bg-[#14110F]">
      <canvas
        ref={(el) => {
          canvasRef.current = el;
          if (canvasElementRef) {
            canvasElementRef.current = el;
          }
        }}
        width={W * CANVAS_SCALE}
        height={H * CANVAS_SCALE}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endPetDrag}
        onPointerCancel={endPetDrag}
        className="pixelated block aspect-[4/3] w-full cursor-pointer touch-none select-none"
        aria-label="Горище Крука — інтерактивна кімната з птахом"
      />
      {!focusMode && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-[#14110F]/85 via-[#14110F]/30 to-transparent px-3.5 py-2 text-xs text-[#DFD2BC]">
          <span className="truncate">
            {skyLabel[currentSky]}
            {isRaining ? ' · Тихий дощ' : ''}
            {showMoonTag ? ` · ${moonInfo.isFullMoon ? 'Повня' : moonInfo.label}` : ''}
          </span>
          <span className="shrink-0 text-[#A99B88]">
            {state.pendingNote
              ? 'Записка на підвіконні'
              : state.expedition
                ? 'У вилазці за вікном'
                : state.currentRaven.stage === 'egg'
                  ? 'Погладьте яйце пальцем'
                  : 'Проведіть пальцем по круку'}
          </span>
        </div>
      )}
    </div>
  );
};
