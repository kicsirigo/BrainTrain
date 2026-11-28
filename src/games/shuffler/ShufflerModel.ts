import type { ShufflerParams } from '../../config/gameConfigs/shuffler.ts';
import type { Rect } from '../shared/geometry.ts';

export interface ShufflerCard {
  cardId: number;
  symbolId: number; // 0..11
  initiallyRevealed: boolean;
}

export interface ShufflerSwap {
  slotA: number;
  slotB: number;
}

export interface ShufflerRound {
  cards: ShufflerCard[];
  initialSlots: number[]; // slot -> cardId
  swaps: ShufflerSwap[];
  finalSlots: number[]; // slot -> cardId after all swaps
  targetCardId: number;
  initialTargetSlot: number;
  finalTargetSlot: number;
  memorizeMs: number;
  shuffleSpeedMs: number;
}

export interface ShufflerLayout {
  cueRect: Rect;
  cardRects: Rect[];
}

function shuffleArray<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateShufflerRound(
  params: ShufflerParams,
  rng: () => number = Math.random,
): ShufflerRound {
  const totalCards = Math.max(2, Math.min(11, params.totalCards));
  const revealedCount = Math.max(
    1,
    Math.min(totalCards, params.revealedCards),
  );
  const numShuffles = Math.max(1, params.numShuffles);

  const symbolPool = shuffleArray(
    Array.from({ length: 12 }, (_, i) => i),
    rng,
  );
  const revealedSlotsSet = new Set(
    shuffleArray(
      Array.from({ length: totalCards }, (_, i) => i),
      rng,
    ).slice(0, revealedCount),
  );

  const cards: ShufflerCard[] = Array.from({ length: totalCards }, (_, i) => ({
    cardId: i,
    symbolId: symbolPool[i % symbolPool.length],
    initiallyRevealed: revealedSlotsSet.has(i),
  }));

  const initialSlots = Array.from({ length: totalCards }, (_, i) => i);
  const revealedCards = cards.filter((c) => c.initiallyRevealed);
  const targetCard =
    revealedCards[Math.floor(rng() * revealedCards.length) % revealedCards.length] ??
    cards[0];
  const targetCardId = targetCard.cardId;
  const initialTargetSlot = initialSlots.indexOf(targetCardId);

  const simSlots = [...initialSlots];
  const swaps: ShufflerSwap[] = [];
  let currentTargetSlot = initialTargetSlot;
  let targetSwaps = 0;
  const minTargetSwaps = numShuffles >= 2 ? Math.ceil(numShuffles / 2) : 1;

  for (let s = 0; s < numShuffles; s++) {
    const remaining = numShuffles - s;
    const mustInvolveTarget = targetSwaps + remaining <= minTargetSwaps;

    let slotA: number;
    let slotB: number;
    if (mustInvolveTarget || rng() < 0.65) {
      slotA = currentTargetSlot;
      slotB =
        (slotA + 1 + Math.floor(rng() * (totalCards - 1))) % totalCards;
    } else {
      slotA = Math.floor(rng() * totalCards) % totalCards;
      slotB =
        (slotA + 1 + Math.floor(rng() * (totalCards - 1))) % totalCards;
    }

    if (slotA === currentTargetSlot || slotB === currentTargetSlot) {
      targetSwaps += 1;
    }

    swaps.push({ slotA, slotB });
    [simSlots[slotA], simSlots[slotB]] = [simSlots[slotB], simSlots[slotA]];
    currentTargetSlot = simSlots.indexOf(targetCardId);
  }

  return {
    cards,
    initialSlots,
    swaps,
    finalSlots: simSlots,
    targetCardId,
    initialTargetSlot,
    finalTargetSlot: simSlots.indexOf(targetCardId),
    memorizeMs: params.memorizeMs,
    shuffleSpeedMs: params.shuffleSpeedMs,
  };
}

export function computeShufflerLayout(
  width: number,
  height: number,
  totalCards: number,
): ShufflerLayout {
  const safeW = Math.max(240, width);
  const safeH = Math.max(320, height);
  const padX = 14;

  const cueRect: Rect = { x: padX, y: 8, width: safeW - padX * 2, height: 32 };

  const rowCounts: number[] =
    totalCards <= 4
      ? [totalCards]
      : totalCards <= 8
        ? [Math.ceil(totalCards / 2), Math.floor(totalCards / 2)]
        : [4, 4, totalCards - 8];

  const areaTop = 58;
  const areaH = Math.max(180, safeH - areaTop - 16);
  const maxCols = Math.max(...rowCounts);
  const rows = rowCounts.length;
  const colGap = 10;
  const rowGap = 14;

  const cardW = Math.min(
    78,
    Math.max(48, (safeW - padX * 2 - colGap * (maxCols - 1)) / maxCols),
  );
  const cardH = Math.min(
    110,
    Math.max(64, (areaH - rowGap * (rows - 1)) / rows),
  );

  const totalGridH = rows * cardH + (rows - 1) * rowGap;
  const startY = areaTop + Math.max(0, (areaH - totalGridH) / 2);

  const cardRects: Rect[] = [];
  for (let r = 0; r < rows; r++) {
    const count = rowCounts[r];
    const rowW = count * cardW + (count - 1) * colGap;
    const rowX = (safeW - rowW) / 2;
    const y = startY + r * (cardH + rowGap);
    for (let c = 0; c < count; c++) {
      cardRects.push({
        x: rowX + c * (cardW + colGap),
        y,
        width: cardW,
        height: cardH,
      });
    }
  }

  return {
    cueRect,
    cardRects,
  };
}
