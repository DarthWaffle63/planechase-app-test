const CARD_BACK_SRC = "OPCA_Cards/card_back.png?v=11";
const STORAGE_KEY = "planechase-deck-state-v2";
const LEGACY_STORAGE_KEY = "planechase-deck-state-v1";
const LONG_PRESS_DURATION = 3000; // 3 seconds in milliseconds
const HOLD_INDICATOR_DELAY = 400;
const MOVE_CANCEL_THRESHOLD = 12; // px movement allowed before canceling a tap/hold
const DOUBLE_TAP_DELAY = 250; // ms window for double-tap zoom
const DOUBLE_TAP_DISTANCE = 36; // px distance allowed between double-tap taps
const CARD_ASPECT_RATIO = 1490 / 1040; // Landscape-rotated Planechase card ratio
const PRELOAD_AHEAD = 4;
const MAX_IMAGE_CACHE = 10;
const MAX_HISTORY = 25;
const TOAST_DURATION = 2200;
const DIE_ROLL_DURATION = 900;
const DIE_HIDE_DELAY_BLANK = 2400;
const DIE_HIDE_DELAY_SPECIAL = 3800;
const DIE_HIDE_DELAY_ACTION = 6000;
const COIN_FLIP_DURATION = 650;
const COIN_HIDE_DELAY = 2400;

const DIE_FACES = [
  { id: "planeswalk", label: "Planeswalk!", x: 0, y: 0, tone: "planeswalk" },
  { id: "chaos", label: "Chaos!", x: 0, y: 180, tone: "chaos" },
  { id: "blank", label: "Blank", x: 0, y: -90, tone: "blank" },
  { id: "blank", label: "Blank", x: 0, y: 90, tone: "blank" },
  { id: "blank", label: "Blank", x: -90, y: 0, tone: "blank" },
  { id: "blank", label: "Blank", x: 90, y: 0, tone: "blank" },
];

const PLANES = ALL_CARDS.filter((card) => card.type === "Plane");
const PHENOMENA = ALL_CARDS.filter((card) => card.type === "Phenomenon");
const CARD_BY_ID = new Map(ALL_CARDS.map((card) => [card.id, card]));

// Core game state
let planarDeck = []; // Unrevealed planar deck: index 0 is top, last is bottom
let activeCards = []; // 0 cards before first reveal, 1 normally, 2 during Spatial Merging
let discardPile = []; // Previously visited cards (bottomed/used)
let isFaceUp = false;
let hasActiveGame = false;
let isZoomed = false;

// Special card trigger & table state
let planeCounters = {}; // { [cardId]: number }
let chaoticAetherActive = false;
let turnDirection = "cw"; // "cw" | "ccw"
let turnDirectionSeen = false;
let turnRollCount = 0;
let dualViewMode = "split"; // "split" | "0" | "1"
let historyStack = [];

// Tracks discard pile mutations so the modal only rebuilds when needed
let discardVersion = 0;
let renderedDiscardVersion = -1;

// Bounded LRU cache of preloaded Image objects
const imageCache = new Map();
const cardBackImage = new Image();

// Pointer / tap / long-press state tracking
let pressTimer = null;
let indicatorTimer = null;
let toastTimer = null;
let tapTimer = null;
let activePointerId = null;
let pressStartX = 0;
let pressStartY = 0;
let longPressTriggered = false;
let lastTapX = 0;
let lastTapY = 0;
let isSecondTap = false;

// Screen Wake Lock handle
let wakeLock = null;

// Planar Die 3D rotation & timer state
let dieRotX = 0;
let dieRotY = 0;
let dieResultTimer = null;
let dieHideTimer = null;

// Coin flip timer state
let coinResultTimer = null;
let coinHideTimer = null;

// Pending leave-trigger confirmation callback
let pendingLeaveConfirm = null;

// Track whether offline precaching is complete
let offlineCacheDone = false;

// DOM Elements
const activeCardImg = document.getElementById("active-card");
const dualCardStage = document.getElementById("dual-card-stage");
const dualCardImgs = [
  document.getElementById("dual-card-0"),
  document.getElementById("dual-card-1"),
];
const cardStage = document.getElementById("card-stage");
const cardContainer = document.getElementById("card-container");
const deckCounter = document.getElementById("deck-counter");
const chaoticAetherBadge = document.getElementById("chaotic-aether-badge");
const turnDirectionBadge = document.getElementById("turn-direction-badge");
const offlineStatusBtn = document.getElementById("offline-status");
const menuBtn = document.getElementById("menu-btn");
const holdIndicator = document.getElementById("hold-indicator");
const toastIndicator = document.getElementById("toast-indicator");
const cardActionBar = document.getElementById("card-action-bar");
const rollCostBtn = document.getElementById("roll-cost-btn");
const rollDieBtn = document.getElementById("roll-die-btn");
const diceOverlay = document.getElementById("dice-overlay");
const diceCube = document.getElementById("dice-cube");
const diceResult = document.getElementById("dice-result");
const diceSubnote = document.getElementById("dice-subnote");
const diceActions = document.getElementById("dice-actions");
const coinOverlay = document.getElementById("coin-overlay");
const coinDisc = document.getElementById("coin-disc");
const coinResult = document.getElementById("coin-result");
const mainMenu = document.getElementById("main-menu");
const continueBtn = document.getElementById("continue-btn");
const menuNewDeckBtn = document.getElementById("menu-new-deck-btn");
const menuDiscardBtn = document.getElementById("menu-discard-btn");
const menuOfflineStatusBtn = document.getElementById("menu-offline-status");
const discardModal = document.getElementById("discard-modal");
const discardTitle = document.getElementById("discard-title");
const closeModalBtn = document.getElementById("close-modal-btn");
const discardGrid = document.getElementById("discard-grid");
const actionModal = document.getElementById("action-modal");
const actionModalTitle = document.getElementById("action-modal-title");
const actionModalSubtitle = document.getElementById("action-modal-subtitle");
const actionModalCloseBtn = document.getElementById("action-modal-close-btn");
const actionModalBody = document.getElementById("action-modal-body");
const actionModalFooter = document.getElementById("action-modal-footer");
const inspectModal = document.getElementById("inspect-modal");
const inspectCardImg = document.getElementById("inspect-card-img");
const inspectCloseBtn = document.getElementById("inspect-close-btn");
const leaveModal = document.getElementById("leave-modal");
const leaveModalList = document.getElementById("leave-modal-list");
const leaveCancelBtn = document.getElementById("leave-cancel-btn");
const leaveConfirmBtn = document.getElementById("leave-confirm-btn");

// Cryptographically backed random integer in [0, max)
function getRandomInt(max) {
  if (window.crypto && window.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return Math.floor((arr[0] / 4294967296) * max);
  }
  return Math.floor(Math.random() * max);
}

// Fisher-Yates Shuffle
function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = getRandomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getTotalDeckCount() {
  return planarDeck.length + activeCards.length + discardPile.length;
}

function getRemainingCount() {
  return planarDeck.length + (isFaceUp ? activeCards.length : 0);
}

function captureSnapshot() {
  return {
    planarDeckIds: planarDeck.map((c) => c.id),
    activeCardIds: activeCards.map((c) => c.id),
    discardIds: discardPile.map((c) => c.id),
    isFaceUp,
    planeCounters: { ...planeCounters },
    chaoticAetherActive,
    turnDirection,
    turnDirectionSeen,
    dualViewMode,
  };
}

function pushHistory() {
  historyStack.push(captureSnapshot());
  if (historyStack.length > MAX_HISTORY) {
    historyStack.shift();
  }
}

function restoreSnapshot(snap) {
  const restoredDeck = snap.planarDeckIds.map((id) => CARD_BY_ID.get(id));
  const restoredActive = snap.activeCardIds.map((id) => CARD_BY_ID.get(id));
  const restoredDiscard = snap.discardIds.map((id) => CARD_BY_ID.get(id));
  if (
    restoredDeck.some((c) => !c) ||
    restoredActive.some((c) => !c) ||
    restoredDiscard.some((c) => !c)
  ) {
    return false;
  }

  planarDeck = restoredDeck;
  activeCards = restoredActive;
  discardPile = restoredDiscard;
  discardVersion++;
  isFaceUp = Boolean(snap.isFaceUp);
  planeCounters = snap.planeCounters ? { ...snap.planeCounters } : {};
  chaoticAetherActive = Boolean(snap.chaoticAetherActive);
  turnDirection = snap.turnDirection === "ccw" ? "ccw" : "cw";
  turnDirectionSeen = Boolean(snap.turnDirectionSeen);
  dualViewMode =
    activeCards.length === 2 && (snap.dualViewMode === "0" || snap.dualViewMode === "1")
      ? snap.dualViewMode
      : "split";
  return true;
}

function saveState() {
  try {
    const payload = {
      ...captureSnapshot(),
      turnRollCount,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors (private mode or quota)
  }
}

function loadLegacyState() {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) {
      return false;
    }

    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      !Array.isArray(parsed.deckIds) ||
      !Array.isArray(parsed.discardIds) ||
      parsed.deckIds.length === 0 ||
      typeof parsed.currentIndex !== "number" ||
      parsed.currentIndex < 0 ||
      parsed.currentIndex >= parsed.deckIds.length
    ) {
      return false;
    }

    const fullDeck = parsed.deckIds.map((id) => CARD_BY_ID.get(id));
    const restoredDiscard = parsed.discardIds.map((id) => CARD_BY_ID.get(id));
    if (fullDeck.some((c) => !c) || restoredDiscard.some((c) => !c)) {
      return false;
    }

    const faceUp = Boolean(parsed.isFaceUp);
    if (faceUp) {
      activeCards = [fullDeck[parsed.currentIndex]];
      planarDeck = fullDeck.slice(parsed.currentIndex + 1);
    } else {
      activeCards = [];
      planarDeck = fullDeck.slice(parsed.currentIndex);
    }

    discardPile = restoredDiscard;
    discardVersion++;
    isFaceUp = faceUp;
    planeCounters = {};
    initCountersForCards(activeCards);
    chaoticAetherActive = false;
    turnDirection = "cw";
    turnDirectionSeen = false;
    turnRollCount = 0;
    dualViewMode = "split";
    historyStack = [];
    saveState();
    return true;
  } catch {
    return false;
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return loadLegacyState();
    }

    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      !Array.isArray(parsed.planarDeckIds) ||
      !Array.isArray(parsed.activeCardIds) ||
      !Array.isArray(parsed.discardIds) ||
      parsed.planarDeckIds.length + parsed.activeCardIds.length + parsed.discardIds.length === 0
    ) {
      return false;
    }

    if (!restoreSnapshot(parsed)) {
      return false;
    }

    turnRollCount =
      typeof parsed.turnRollCount === "number" && parsed.turnRollCount >= 0
        ? Math.floor(parsed.turnRollCount)
        : 0;
    historyStack = [];
    return true;
  } catch {
    return false;
  }
}

// Preload and decode a single card image with bounded LRU eviction
function preloadImage(src) {
  if (!src) {
    return;
  }

  if (imageCache.has(src)) {
    const existing = imageCache.get(src);
    imageCache.delete(src);
    imageCache.set(src, existing);
    return;
  }

  const img = new Image();
  img.onerror = () => {
    if (imageCache.get(src) === img) {
      imageCache.delete(src);
    }
  };
  img.src = src;
  imageCache.set(src, img);

  if (img.decode) {
    img.decode().catch(() => {});
  }

  if (imageCache.size > MAX_IMAGE_CACHE) {
    const oldestKey = imageCache.keys().next().value;
    imageCache.delete(oldestKey);
  }
}

function preloadUpcoming(count = PRELOAD_AHEAD) {
  for (const card of activeCards) {
    preloadImage(card.img);
  }
  const limit = Math.min(count, planarDeck.length);
  for (let i = 0; i < limit; i++) {
    preloadImage(planarDeck[i].img);
  }
}

// Ensure at least `minCount` cards exist in `planarDeck` (reshuffling discardPile onto bottom if needed)
function ensurePlanarDeckHas(minCount, { avoidTopId = null, silent = false } = {}) {
  if (planarDeck.length >= minCount || discardPile.length === 0) {
    return false;
  }

  const wasEmpty = planarDeck.length === 0;
  const reshuffled = shuffle(discardPile);
  if (wasEmpty && avoidTopId && reshuffled.length > 1 && reshuffled[0].id === avoidTopId) {
    const swapIdx = 1 + getRandomInt(reshuffled.length - 1);
    [reshuffled[0], reshuffled[swapIdx]] = [reshuffled[swapIdx], reshuffled[0]];
  }

  planarDeck.push(...reshuffled);
  discardPile = [];
  discardVersion++;

  if (!silent) {
    showToast("Deck Reshuffled");
  }
  return true;
}

function putOnBottom(cards) {
  if (Array.isArray(cards) && cards.length > 0) {
    planarDeck.push(...cards);
  }
}

function drawTopCard(avoidTopId = null) {
  ensurePlanarDeckHas(1, { avoidTopId });
  return planarDeck.shift() || null;
}

// Non-destructive scan of the top of planarDeck (reshuffling discard onto bottom only if needed)
function inspectUntilPlanes(planeCount) {
  let planesFound = planarDeck.filter((c) => c.type === "Plane").length;
  if (planesFound < planeCount && discardPile.length > 0) {
    ensurePlanarDeckHas(planarDeck.length + discardPile.length);
  }

  const planes = [];
  const skippedPhenomena = [];
  let consumedCount = 0;

  for (let i = 0; i < planarDeck.length && planes.length < planeCount; i++) {
    const card = planarDeck[i];
    consumedCount++;
    if (card.type === "Plane") {
      planes.push(card);
    } else {
      skippedPhenomena.push(card);
    }
  }

  return { planes, skippedPhenomena, consumedCount };
}

function isShowingSplitDual() {
  return isFaceUp && activeCards.length === 2 && dualViewMode === "split";
}

function getDisplayedSingleCard() {
  if (!isFaceUp || activeCards.length === 0) {
    return null;
  }
  if (activeCards.length === 1) {
    return activeCards[0];
  }
  if (dualViewMode === "0") {
    return activeCards[0];
  }
  if (dualViewMode === "1") {
    return activeCards[1];
  }
  return null;
}

function applyZoomTransform() {
  if (!isZoomed || isShowingSplitDual()) {
    cardStage.style.transform = "";
    return;
  }

  const vw = cardContainer.clientWidth || window.innerWidth;
  const vh = cardContainer.clientHeight || window.innerHeight;
  const cardH = Math.min(vh, vw / CARD_ASPECT_RATIO);
  const cardW = cardH * CARD_ASPECT_RATIO;

  const scale = Math.min((vw * 0.94) / (cardW * 0.84), (vh * 0.84) / (cardH * 0.3), 2.4);
  const offsetY = -0.28 * cardH * scale + 10;
  cardStage.style.transform = `translateY(${offsetY.toFixed(1)}px) scale(${scale.toFixed(3)})`;
}

function setZoomed(zoomed) {
  isZoomed = Boolean(zoomed) && isFaceUp && !isShowingSplitDual();
  applyZoomTransform();
}

function toggleZoom(tapX = null) {
  if (!isFaceUp) {
    return;
  }

  if (isShowingSplitDual()) {
    // Double-tapping left or right half focuses that merged plane for easy reading
    const slot = tapX !== null && tapX >= cardContainer.clientWidth / 2 ? "1" : "0";
    dualViewMode = slot;
    updateUI();
    setZoomed(true);
    return;
  }

  setZoomed(!isZoomed);
}

// Card lifecycle & counter helpers
function initCountersForCards(cards) {
  planeCounters = {};
  for (const card of cards) {
    const counterSpec = card.mechanics?.counter;
    if (counterSpec) {
      planeCounters[card.id] = counterSpec.initial ?? 0;
    }
  }
}

function adjustPlaneCounter(cardId, delta) {
  const card = activeCards.find((c) => c.id === cardId);
  const spec = card?.mechanics?.counter;
  if (!card || !spec) {
    return;
  }

  const prev = planeCounters[cardId] ?? spec.initial ?? 0;
  const next = Math.max(0, prev + delta);
  planeCounters[cardId] = next;

  if (spec.planeswalkAt && prev < spec.planeswalkAt && next >= spec.planeswalkAt) {
    showToast(`${card.name} reached ${next} ${spec.label} counters — Planeswalk!`);
    if (navigator.vibrate) {
      navigator.vibrate([30, 50, 50]);
    }
  }

  saveState();
  renderActionBar();
}

function onEnterCards(cards) {
  initCountersForCards(cards);

  for (const card of cards) {
    const encounter = card.mechanics?.onEncounter;
    if (encounter === "chaoticAether") {
      chaoticAetherActive = true;
      showToast("Chaotic Aether: Blanks count as Chaos!");
    } else if (encounter === "timeDistortion") {
      turnDirection = turnDirection === "cw" ? "ccw" : "cw";
      turnDirectionSeen = true;
      showToast(
        turnDirection === "ccw"
          ? "Turn Order Reversed: ↺ Counterclockwise"
          : "Turn Order Reversed: ↻ Clockwise"
      );
    }
  }
}

function clearChaoticAetherIfLeavingPlane(leavingCards) {
  if (chaoticAetherActive && leavingCards.some((card) => card.type === "Plane")) {
    chaoticAetherActive = false;
  }
}

function getLeaveWarnings(cards) {
  const warnings = [];
  for (const card of cards) {
    const leaveTemplate = card.mechanics?.onLeave;
    if (!leaveTemplate) {
      continue;
    }

    const counterVal = planeCounters[card.id] ?? 0;
    if (card.mechanics.onLeaveRequiresCounter && counterVal <= 0) {
      continue;
    }

    warnings.push({
      card,
      text: leaveTemplate.replace(/\{N\}/g, String(counterVal)),
    });
  }
  return warnings;
}

// Build a 40-card deck: 36 Planes + 4 Phenomena
function buildNewDeck({ persist = true } = {}) {
  const selectedPlanes = shuffle(PLANES).slice(0, 36);
  const selectedPhenomena = shuffle(PHENOMENA).slice(0, 4);

  planarDeck = shuffle([...selectedPlanes, ...selectedPhenomena]);
  activeCards = [];
  discardPile = [];
  discardVersion++;
  isFaceUp = false;
  planeCounters = {};
  chaoticAetherActive = false;
  turnDirection = "cw";
  turnDirectionSeen = false;
  turnRollCount = 0;
  dualViewMode = "split";
  historyStack = [];

  hideToast();
  hideDieOverlay();
  hideCoinOverlay();
  closeActionModal();
  closeInspectModal();
  closeLeaveModal();
  setZoomed(false);

  if (persist) {
    hasActiveGame = true;
    saveState();
  }
  updateUI();
}

function updateMenuUI() {
  menuDiscardBtn.textContent = `Discard Pile (${discardPile.length})`;

  if (hasActiveGame && getTotalDeckCount() > 0) {
    continueBtn.hidden = false;
    continueBtn.textContent = `Continue Game (${getRemainingCount()} / ${getTotalDeckCount()})`;
  } else {
    continueBtn.hidden = true;
  }
}

function openMainMenu() {
  clearPendingTap();
  cancelActivePress();
  hideToast();
  hideDieOverlay();
  hideCoinOverlay();
  setZoomed(false);
  updateMenuUI();
  mainMenu.classList.remove("hidden");
}

function closeMainMenu() {
  mainMenu.classList.add("hidden");
}

function updateStatusBadges() {
  chaoticAetherBadge.hidden = !chaoticAetherActive;

  if (turnDirectionSeen || turnDirection === "ccw") {
    turnDirectionBadge.hidden = false;
    const isCCW = turnDirection === "ccw";
    turnDirectionBadge.textContent = isCCW ? "↺ CCW" : "↻ CW";
    turnDirectionBadge.classList.toggle("is-cw", !isCCW);
  } else {
    turnDirectionBadge.hidden = true;
  }

  rollCostBtn.textContent = turnRollCount === 0 ? "Roll: Free" : `Roll: {${turnRollCount}}`;
  rollCostBtn.classList.toggle("is-paid", turnRollCount > 0);
}

function renderActionBar() {
  if (!isFaceUp || activeCards.length === 0) {
    cardActionBar.replaceChildren();
    cardActionBar.classList.add("hidden");
    return;
  }

  const fragment = document.createDocumentFragment();
  let itemCount = 0;

  // Dual-plane split/focus toggle when Spatial Merging is active
  if (activeCards.length === 2) {
    const group = document.createElement("div");
    group.className = "view-toggle-group";

    const modes = [
      { id: "split", label: "Split" },
      { id: "0", label: "Plane 1" },
      { id: "1", label: "Plane 2" },
    ];

    for (const mode of modes) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `view-toggle-btn${dualViewMode === mode.id ? " is-active" : ""}`;
      btn.textContent = mode.label;
      btn.addEventListener("click", () => {
        dualViewMode = mode.id;
        setZoomed(false);
        saveState();
        updateUI();
      });
      group.appendChild(btn);
    }

    fragment.appendChild(group);
    itemCount++;
  }

  for (const card of activeCards) {
    const mech = card.mechanics;

    // On-plane counter widget (Aretopolis, Kilnspire District, Mount Keralia, Naar Isle)
    if (mech?.counter) {
      const spec = mech.counter;
      const count = planeCounters[card.id] ?? spec.initial ?? 0;
      const isMaxed = Boolean(spec.planeswalkAt && count >= spec.planeswalkAt);

      const widget = document.createElement("div");
      widget.className = `counter-widget${isMaxed ? " is-maxed" : ""}`;

      const minusBtn = document.createElement("button");
      minusBtn.type = "button";
      minusBtn.className = "counter-btn";
      minusBtn.textContent = "−";
      minusBtn.setAttribute("aria-label", `Decrease ${spec.label} counters`);
      minusBtn.addEventListener("click", () => adjustPlaneCounter(card.id, -1));

      const label = document.createElement("span");
      label.className = "counter-label";
      const prefix = activeCards.length === 2 ? `${card.name.split(" ")[0]} ` : "";
      const limitStr = spec.planeswalkAt ? `/${spec.planeswalkAt}` : "";
      label.textContent = `${prefix}${spec.label}: ${count}${limitStr}`;

      if (spec.summary && count > 0) {
        const sub = document.createElement("span");
        sub.className = "counter-sub";
        sub.textContent = `(${spec.summary.replace(/\{N\}/g, String(count))})`;
        label.appendChild(sub);
      }

      const plusBtn = document.createElement("button");
      plusBtn.type = "button";
      plusBtn.className = "counter-btn";
      plusBtn.textContent = "+";
      plusBtn.setAttribute("aria-label", `Increase ${spec.label} counters`);
      plusBtn.addEventListener("click", () => adjustPlaneCounter(card.id, 1));

      widget.append(minusBtn, label, plusBtn);
      fragment.appendChild(widget);
      itemCount++;

      // Alert button when Aretopolis hits 10 scroll counters
      if (isMaxed) {
        const alertBtn = document.createElement("button");
        alertBtn.type = "button";
        alertBtn.className = "action-chip action-chip-alert";
        alertBtn.textContent = "10 Scrolls — Planeswalk!";
        alertBtn.addEventListener("click", () => requestAdvanceCard());
        fragment.appendChild(alertBtn);
        itemCount++;
      }
    }

    // Coin flipper button (Mirrored Depths)
    if (mech?.utility === "coinFlip") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "action-chip action-chip-primary";
      btn.textContent = "Flip Coin";
      btn.addEventListener("click", flipCoin);
      fragment.appendChild(btn);
      itemCount++;
    }

    // Chaos deck manipulation triggers (Pools of Becoming, Stairs to Infinity)
    if (mech?.onChaos === "poolsOfBecoming") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "action-chip action-chip-chaos";
      btn.textContent = mech.actionLabel || "Chaos: Reveal Top 3";
      btn.addEventListener("click", triggerPoolsOfBecoming);
      fragment.appendChild(btn);
      itemCount++;
    } else if (mech?.onChaos === "stairsToInfinity") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "action-chip action-chip-chaos";
      btn.textContent = mech.actionLabel || "Chaos: Peek Top Card";
      btn.addEventListener("click", triggerStairsToInfinity);
      fragment.appendChild(btn);
      itemCount++;
    }

    // Phenomenon encounter actions
    if (card.type === "Phenomenon") {
      const btn = document.createElement("button");
      btn.type = "button";
      if (mech?.onEncounter === "interplanarTunnel") {
        btn.className = "action-chip action-chip-primary";
        btn.textContent = mech.actionLabel || "Reveal 5 Planes";
        btn.addEventListener("click", triggerInterplanarTunnel);
      } else if (mech?.onEncounter === "spatialMerging") {
        btn.className = "action-chip action-chip-primary";
        btn.textContent = mech.actionLabel || "Merge 2 Planes";
        btn.addEventListener("click", triggerSpatialMerging);
      } else {
        btn.className = "action-chip action-chip-phenomenon";
        btn.textContent = "Phenomenon — Planeswalk →";
        btn.addEventListener("click", () => requestAdvanceCard());
      }
      fragment.appendChild(btn);
      itemCount++;
    }
  }

  cardActionBar.replaceChildren(fragment);
  cardActionBar.classList.toggle("hidden", itemCount === 0);
}

function updateUI() {
  deckCounter.textContent = `${getRemainingCount()} / ${getTotalDeckCount()}`;
  updateStatusBadges();

  if (isShowingSplitDual()) {
    activeCardImg.classList.add("hidden");
    dualCardStage.classList.remove("hidden");
    dualCardImgs[0].src = activeCards[0].img;
    dualCardImgs[0].alt = activeCards[0].name;
    dualCardImgs[1].src = activeCards[1].img;
    dualCardImgs[1].alt = activeCards[1].name;
  } else {
    dualCardStage.classList.add("hidden");
    activeCardImg.classList.remove("hidden");
    const singleCard = getDisplayedSingleCard();
    if (singleCard) {
      activeCardImg.src = singleCard.img;
      activeCardImg.alt = singleCard.name;
    } else {
      activeCardImg.src = CARD_BACK_SRC;
      activeCardImg.alt = "Face-down Planechase Card";
    }
  }

  renderActionBar();
  updateMenuUI();
  preloadUpcoming();
}

// ==========================================
// Card Trigger Implementations
// ==========================================

// Spatial Merging (#07): Reveal until 2 Planes, enter dual-plane mode
function triggerSpatialMerging() {
  hideDieOverlay();
  hideCoinOverlay();
  setZoomed(false);

  const { planes, skippedPhenomena, consumedCount } = inspectUntilPlanes(2);
  if (planes.length === 0) {
    showToast("No Planes available to merge");
    return;
  }

  pushHistory();
  planarDeck.splice(0, consumedCount);

  if (activeCards.length > 0) {
    discardPile.push(...activeCards);
    discardVersion++;
  }

  if (skippedPhenomena.length > 0) {
    putOnBottom(shuffle(skippedPhenomena));
  }

  activeCards = planes;
  dualViewMode = "split";
  isFaceUp = true;
  onEnterCards(activeCards);

  const skippedNote =
    skippedPhenomena.length > 0 ? ` (${skippedPhenomena.length} phenomenon bottomed)` : "";
  showToast(
    planes.length === 2
      ? `Merged: ${planes[0].name} + ${planes[1].name}${skippedNote}`
      : `Planeswalked to ${planes[0].name}`
  );

  saveState();
  updateUI();
}

// Helper to create a properly rotated landscape thumbnail element
function createRotatedCardFrame(card) {
  const frame = document.createElement("div");
  frame.className = "card-rot-frame";

  const img = document.createElement("img");
  img.src = card.img;
  img.alt = card.name;
  img.loading = "eager";

  frame.appendChild(img);
  return frame;
}

function openInspectModal(card) {
  inspectCardImg.src = card.img;
  inspectCardImg.alt = card.name;
  inspectModal.classList.remove("hidden");
}

function closeInspectModal() {
  inspectModal.classList.add("hidden");
}

function closeActionModal() {
  actionModal.classList.add("hidden");
  actionModalBody.replaceChildren();
  actionModalFooter.replaceChildren();
  actionModalFooter.classList.add("hidden");
}

// Interplanar Tunnel (#02): Reveal 5 Planes, pick 1 to planeswalk to, bottom rest randomly
function triggerInterplanarTunnel() {
  clearPendingTap();
  cancelActivePress();
  hideDieOverlay();
  hideCoinOverlay();
  setZoomed(false);

  const { planes, skippedPhenomena, consumedCount } = inspectUntilPlanes(5);
  if (planes.length === 0) {
    showToast("No Planes available in planar deck");
    return;
  }

  let selectedIndex = -1;

  actionModalTitle.textContent = "Interplanar Tunnel";
  actionModalSubtitle.textContent = `Choose 1 of ${planes.length} revealed Planes. The rest go to the bottom in random order.`;
  actionModalCloseBtn.textContent = "Cancel";

  const bodyFrag = document.createDocumentFragment();
  if (skippedPhenomena.length > 0) {
    const note = document.createElement("p");
    note.className = "action-note";
    note.textContent = `Skipped ${skippedPhenomena.length} Phenomenon card${skippedPhenomena.length > 1 ? "s" : ""} (will be bottomed randomly).`;
    bodyFrag.appendChild(note);
  }

  const grid = document.createElement("div");
  grid.className = "action-card-grid";

  const cardItems = [];

  const confirmBtn = document.createElement("button");
  confirmBtn.type = "button";
  confirmBtn.className = "modal-btn modal-btn-primary";
  confirmBtn.textContent = "Select a Plane";
  confirmBtn.disabled = true;

  planes.forEach((plane, index) => {
    const item = document.createElement("div");
    item.className = "action-card-item";

    const frame = createRotatedCardFrame(plane);

    const meta = document.createElement("div");
    meta.className = "action-card-meta";

    const nameEl = document.createElement("span");
    nameEl.className = "action-card-name";
    nameEl.textContent = plane.name;

    const inspectBtn = document.createElement("button");
    inspectBtn.type = "button";
    inspectBtn.className = "mini-btn";
    inspectBtn.textContent = "Zoom";
    inspectBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openInspectModal(plane);
    });

    meta.append(nameEl, inspectBtn);
    item.append(frame, meta);

    item.addEventListener("click", () => {
      selectedIndex = index;
      cardItems.forEach((el, idx) => el.classList.toggle("is-selected", idx === selectedIndex));
      confirmBtn.disabled = false;
      confirmBtn.textContent = `Planeswalk to ${plane.name}`;
    });

    cardItems.push(item);
    grid.appendChild(item);
  });

  bodyFrag.appendChild(grid);
  actionModalBody.replaceChildren(bodyFrag);

  confirmBtn.addEventListener("click", () => {
    if (selectedIndex < 0) {
      return;
    }

    const chosenPlane = planes[selectedIndex];
    const remainingPlanes = planes.filter((_, idx) => idx !== selectedIndex);

    pushHistory();
    planarDeck.splice(0, consumedCount);

    if (activeCards.length > 0) {
      discardPile.push(...activeCards);
      discardVersion++;
    }

    putOnBottom(shuffle([...remainingPlanes, ...skippedPhenomena]));

    activeCards = [chosenPlane];
    dualViewMode = "split";
    isFaceUp = true;
    onEnterCards(activeCards);

    closeActionModal();
    saveState();
    updateUI();
    showToast(`Planeswalked to ${chosenPlane.name}`);
  });

  actionModalFooter.replaceChildren(confirmBtn);
  actionModalFooter.classList.remove("hidden");
  actionModal.classList.remove("hidden");
}

// Pools of Becoming (#63): Reveal top 3, resolve all chaos abilities, reorder to bottom
function triggerPoolsOfBecoming() {
  clearPendingTap();
  cancelActivePress();
  hideDieOverlay();
  hideCoinOverlay();
  setZoomed(false);

  ensurePlanarDeckHas(3);
  const revealed = planarDeck.slice(0, 3);
  if (revealed.length === 0) {
    showToast("Planar deck is empty");
    return;
  }

  let ordered = [...revealed];

  actionModalTitle.textContent = "Pools of Becoming — Chaos";
  actionModalSubtitle.textContent =
    "Resolve each revealed Plane's Chaos ability, then order them for the bottom of your planar deck.";
  actionModalCloseBtn.textContent = "Cancel";

  function renderPoolsList() {
    const frag = document.createDocumentFragment();

    const note = document.createElement("p");
    note.className = "action-note";
    note.textContent = "Order from 1st (higher in deck) to last (very bottom). Tap Zoom to read.";
    frag.appendChild(note);

    const grid = document.createElement("div");
    grid.className = "action-card-grid is-three";

    ordered.forEach((card, index) => {
      const item = document.createElement("div");
      item.className = "action-card-item";

      const frame = createRotatedCardFrame(card);
      frame.addEventListener("click", () => openInspectModal(card));

      const meta = document.createElement("div");
      meta.className = "action-card-meta";

      const nameEl = document.createElement("span");
      nameEl.className = "action-card-name";
      nameEl.textContent = card.name;

      const tag = document.createElement("span");
      const isPhenomenon = card.type === "Phenomenon";
      tag.className = `action-card-tag${isPhenomenon ? " is-phenomenon" : ""}`;
      tag.textContent = isPhenomenon ? "Phenomenon" : "Chaos Triggers";

      meta.append(nameEl, tag);

      const controls = document.createElement("div");
      controls.className = "action-card-controls";

      const leftBtn = document.createElement("button");
      leftBtn.type = "button";
      leftBtn.className = "mini-btn";
      leftBtn.textContent = "← Earlier";
      leftBtn.disabled = index === 0;
      leftBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (index > 0) {
          [ordered[index - 1], ordered[index]] = [ordered[index], ordered[index - 1]];
          renderPoolsList();
        }
      });

      const orderBadge = document.createElement("span");
      orderBadge.className = "order-badge";
      orderBadge.textContent =
        index === ordered.length - 1 ? `#${index + 1} (Bottom)` : `#${index + 1}`;

      const rightBtn = document.createElement("button");
      rightBtn.type = "button";
      rightBtn.className = "mini-btn";
      rightBtn.textContent = "Later →";
      rightBtn.disabled = index === ordered.length - 1;
      rightBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (index < ordered.length - 1) {
          [ordered[index + 1], ordered[index]] = [ordered[index], ordered[index + 1]];
          renderPoolsList();
        }
      });

      const zoomBtn = document.createElement("button");
      zoomBtn.type = "button";
      zoomBtn.className = "mini-btn";
      zoomBtn.textContent = "Zoom";
      zoomBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openInspectModal(card);
      });

      controls.append(leftBtn, orderBadge, rightBtn, zoomBtn);
      item.append(frame, meta, controls);
      grid.appendChild(item);
    });

    frag.appendChild(grid);
    actionModalBody.replaceChildren(frag);
  }

  renderPoolsList();

  const confirmBtn = document.createElement("button");
  confirmBtn.type = "button";
  confirmBtn.className = "modal-btn modal-btn-primary";
  confirmBtn.textContent = `Put ${revealed.length} on Bottom`;
  confirmBtn.addEventListener("click", () => {
    pushHistory();
    planarDeck.splice(0, revealed.length);
    putOnBottom(ordered);
    closeActionModal();
    saveState();
    updateUI();
    showToast(`Put ${revealed.length} cards on bottom of planar deck`);
  });

  actionModalFooter.replaceChildren(confirmBtn);
  actionModalFooter.classList.remove("hidden");
  actionModal.classList.remove("hidden");
}

// Stairs to Infinity (#73): Peek top card, keep on top or put on bottom
function triggerStairsToInfinity() {
  clearPendingTap();
  cancelActivePress();
  hideDieOverlay();
  hideCoinOverlay();
  setZoomed(false);

  ensurePlanarDeckHas(1);
  const topCard = planarDeck[0];
  if (!topCard) {
    showToast("Planar deck is empty");
    return;
  }

  actionModalTitle.textContent = "Stairs to Infinity — Chaos";
  actionModalSubtitle.textContent =
    "Reveal the top card of your planar deck. You may put it on the bottom.";
  actionModalCloseBtn.textContent = "Close";

  const wrap = document.createElement("div");
  wrap.className = "peek-card-wrap";

  const frame = createRotatedCardFrame(topCard);
  frame.addEventListener("click", () => openInspectModal(topCard));

  const nameEl = document.createElement("span");
  nameEl.className = "action-card-name";
  nameEl.textContent = `${topCard.name} (${topCard.type})`;

  wrap.append(frame, nameEl);
  actionModalBody.replaceChildren(wrap);

  const keepBtn = document.createElement("button");
  keepBtn.type = "button";
  keepBtn.className = "modal-btn";
  keepBtn.textContent = "Keep on Top";
  keepBtn.addEventListener("click", () => {
    closeActionModal();
    showToast(`Kept ${topCard.name} on top`);
  });

  const bottomBtn = document.createElement("button");
  bottomBtn.type = "button";
  bottomBtn.className = "modal-btn modal-btn-primary";
  bottomBtn.textContent = "Put on Bottom";
  bottomBtn.addEventListener("click", () => {
    pushHistory();
    const moved = planarDeck.shift();
    if (moved) {
      putOnBottom([moved]);
    }
    closeActionModal();
    saveState();
    updateUI();
    showToast(`Put ${topCard.name} on bottom`);
  });

  actionModalFooter.replaceChildren(keepBtn, bottomBtn);
  actionModalFooter.classList.remove("hidden");
  actionModal.classList.remove("hidden");
}

// Planeswalk-away confirmation modal (Sanctum of Serra, Norn's Dominion, Mount Keralia)
function openLeaveModal(warnings, onConfirm) {
  clearPendingTap();
  cancelActivePress();
  hideDieOverlay();
  hideCoinOverlay();
  setZoomed(false);

  pendingLeaveConfirm = onConfirm;

  const frag = document.createDocumentFragment();
  for (const warning of warnings) {
    const item = document.createElement("div");
    item.className = "confirm-trigger-item";

    const title = document.createElement("strong");
    title.textContent = warning.card.name;

    const text = document.createTextNode(warning.text);
    item.append(title, text);
    frag.appendChild(item);
  }

  leaveModalList.replaceChildren(frag);
  leaveModal.classList.remove("hidden");
}

function closeLeaveModal() {
  pendingLeaveConfirm = null;
  leaveModal.classList.add("hidden");
}

// Advance / Planeswalk flow
function performAdvanceCard() {
  pushHistory();
  clearChaoticAetherIfLeavingPlane(activeCards);

  const lastCardId = activeCards[activeCards.length - 1]?.id ?? null;
  if (activeCards.length > 0) {
    discardPile.push(...activeCards);
    discardVersion++;
  }

  // If all remaining cards in planarDeck have been used, reshuffle and present face-down
  if (planarDeck.length === 0 && discardPile.length > 0) {
    ensurePlanarDeckHas(1, { avoidTopId: lastCardId });
    activeCards = [];
    planeCounters = {};
    dualViewMode = "split";
    isFaceUp = false;
    saveState();
    updateUI();
    return;
  }

  const nextCard = drawTopCard(lastCardId);
  if (nextCard) {
    activeCards = [nextCard];
    dualViewMode = "split";
    isFaceUp = true;
    onEnterCards(activeCards);
  } else {
    activeCards = [];
    planeCounters = {};
    isFaceUp = false;
  }

  saveState();
  updateUI();
}

function requestAdvanceCard({ bypassLeaveConfirm = false } = {}) {
  setZoomed(false);
  hideToast();
  hideDieOverlay();
  hideCoinOverlay();

  // First reveal from face-down stack
  if (!isFaceUp) {
    pushHistory();
    if (activeCards.length === 0) {
      const firstCard = drawTopCard();
      if (firstCard) {
        activeCards = [firstCard];
      }
    }
    isFaceUp = activeCards.length > 0;
    dualViewMode = "split";
    if (isFaceUp) {
      onEnterCards(activeCards);
    }
    saveState();
    updateUI();
    return;
  }

  // Special Phenomenon encounter triggers on planeswalk-away
  if (activeCards.length === 1) {
    const encounter = activeCards[0].mechanics?.onEncounter;
    if (encounter === "interplanarTunnel") {
      triggerInterplanarTunnel();
      return;
    }
    if (encounter === "spatialMerging") {
      triggerSpatialMerging();
      return;
    }
  }

  // Planeswalk-away warnings (Sanctum of Serra, Norn's Dominion, Mount Keralia)
  if (!bypassLeaveConfirm) {
    const warnings = getLeaveWarnings(activeCards);
    if (warnings.length > 0) {
      openLeaveModal(warnings, () => {
        closeLeaveModal();
        performAdvanceCard();
      });
      return;
    }
  }

  performAdvanceCard();
}

function previousCard() {
  if (!isFaceUp && historyStack.length === 0) {
    return;
  }

  setZoomed(false);
  hideDieOverlay();
  hideCoinOverlay();

  if (historyStack.length > 0) {
    const prev = historyStack.pop();
    restoreSnapshot(prev);
    saveState();
    updateUI();
    return;
  }

  // Fallback if page was reloaded (historyStack cleared)
  if (discardPile.length > 0) {
    if (activeCards.length > 0) {
      planarDeck.unshift(...activeCards);
    }
    const prevCard = discardPile.pop();
    discardVersion++;
    activeCards = [prevCard];
    dualViewMode = "split";
    isFaceUp = true;
    initCountersForCards(activeCards);
  } else if (isFaceUp) {
    if (activeCards.length > 0) {
      planarDeck.unshift(...activeCards);
      activeCards = [];
    }
    planeCounters = {};
    isFaceUp = false;
  }

  saveState();
  updateUI();
}

function isOverlayOpen() {
  return (
    !discardModal.classList.contains("hidden") ||
    !mainMenu.classList.contains("hidden") ||
    !actionModal.classList.contains("hidden") ||
    !inspectModal.classList.contains("hidden") ||
    !leaveModal.classList.contains("hidden")
  );
}

function openDiscardModal() {
  clearPendingTap();
  hideToast();
  hideDieOverlay();
  hideCoinOverlay();
  setZoomed(false);

  if (renderedDiscardVersion !== discardVersion) {
    discardTitle.textContent = `Discard Pile (${discardPile.length})`;

    if (discardPile.length === 0) {
      const emptyMsg = document.createElement("p");
      emptyMsg.className = "discard-empty";
      emptyMsg.textContent = "Discard pile is empty.";
      discardGrid.replaceChildren(emptyMsg);
    } else {
      const fragment = document.createDocumentFragment();
      for (let i = discardPile.length - 1; i >= 0; i--) {
        const card = discardPile[i];
        const item = document.createElement("div");
        item.className = "discard-item";

        const img = document.createElement("img");
        img.src = card.img;
        img.alt = card.name;
        img.loading = "lazy";

        const label = document.createElement("span");
        label.textContent = `#${i + 1}: ${card.name}`;

        item.append(img, label);
        fragment.appendChild(item);
      }
      discardGrid.replaceChildren(fragment);
    }

    renderedDiscardVersion = discardVersion;
  }

  discardModal.classList.remove("hidden");
}

function hideToast() {
  clearTimeout(toastTimer);
  toastTimer = null;
  toastIndicator.classList.add("hidden");
}

function showToast(message) {
  hideToast();
  toastIndicator.textContent = message;
  toastIndicator.classList.remove("hidden");
  toastTimer = setTimeout(() => {
    toastTimer = null;
    toastIndicator.classList.add("hidden");
  }, TOAST_DURATION);
}

// Coin Flipper (Mirrored Depths #51)
function hideCoinOverlay() {
  clearTimeout(coinResultTimer);
  clearTimeout(coinHideTimer);
  coinResultTimer = null;
  coinHideTimer = null;
  coinOverlay.classList.add("hidden");
}

function flipCoin() {
  if (isOverlayOpen()) {
    return;
  }

  void requestWakeLock();
  hideToast();
  hideDieOverlay();
  clearTimeout(coinResultTimer);
  clearTimeout(coinHideTimer);
  coinResultTimer = null;
  coinHideTimer = null;

  const isWin = getRandomInt(2) === 0;
  coinDisc.textContent = "?";
  coinDisc.classList.remove("is-flipping");
  coinResult.textContent = "Flipping…";
  coinResult.classList.remove("is-win", "is-lose");

  coinOverlay.classList.remove("hidden");
  void coinDisc.offsetWidth;
  coinDisc.classList.add("is-flipping");

  coinResultTimer = setTimeout(() => {
    coinResultTimer = null;
    coinDisc.textContent = isWin ? "H" : "T";
    coinResult.textContent = isWin ? "Heads — Win!" : "Tails — Countered!";
    coinResult.classList.add(isWin ? "is-win" : "is-lose");

    if (navigator.vibrate) {
      navigator.vibrate(isWin ? 25 : [35, 35, 35]);
    }

    coinHideTimer = setTimeout(hideCoinOverlay, COIN_HIDE_DELAY);
  }, COIN_FLIP_DURATION);
}

// Planar Die Roll & Chaos/Planeswalk Integration
function hideDieOverlay() {
  clearTimeout(dieResultTimer);
  clearTimeout(dieHideTimer);
  dieResultTimer = null;
  dieHideTimer = null;
  diceOverlay.classList.add("hidden");
  diceSubnote.classList.add("hidden");
  diceActions.classList.add("hidden");
  diceActions.replaceChildren();
}

function buildDiePostActions(effectiveId) {
  const notes = [];
  const actions = [];

  if (isFaceUp) {
    // Roll-triggered reminders (e.g., Stairs to Infinity: draw a card)
    for (const card of activeCards) {
      if (card.mechanics?.dieRollNote) {
        notes.push(card.mechanics.dieRollNote);
      }
    }

    if (effectiveId === "planeswalk") {
      actions.push({
        label: "Planeswalk →",
        className: "action-chip action-chip-primary",
        onClick: () => {
          hideDieOverlay();
          requestAdvanceCard();
        },
      });
    } else if (effectiveId === "chaos") {
      for (const card of activeCards) {
        const onChaos = card.mechanics?.onChaos;
        if (onChaos === "incrementCounter" && card.mechanics?.counter) {
          adjustPlaneCounter(card.id, 1);
          const count = planeCounters[card.id] ?? 1;
          const summary = card.mechanics.chaosSummary
            ? card.mechanics.chaosSummary.replace(/\{N\}/g, String(count))
            : `+1 ${card.mechanics.counter.label} (${count})`;
          notes.push(`${card.name}: ${summary}`);

          if (
            card.mechanics.counter.planeswalkAt &&
            count >= card.mechanics.counter.planeswalkAt
          ) {
            actions.push({
              label: "10 Scrolls — Planeswalk!",
              className: "action-chip action-chip-alert",
              onClick: () => {
                hideDieOverlay();
                requestAdvanceCard();
              },
            });
          }
        } else if (onChaos === "poolsOfBecoming") {
          actions.push({
            label: "Reveal Top 3 (Pools)",
            className: "action-chip action-chip-chaos",
            onClick: () => {
              hideDieOverlay();
              triggerPoolsOfBecoming();
            },
          });
        } else if (onChaos === "stairsToInfinity") {
          actions.push({
            label: "Peek Top Card (Stairs)",
            className: "action-chip action-chip-chaos",
            onClick: () => {
              hideDieOverlay();
              triggerStairsToInfinity();
            },
          });
        }
      }
    }
  }

  return { notes, actions };
}

function rollPlanarDie() {
  if (isOverlayOpen()) {
    return;
  }

  void requestWakeLock();
  hideToast();
  hideCoinOverlay();
  clearTimeout(dieResultTimer);
  clearTimeout(dieHideTimer);
  dieResultTimer = null;
  dieHideTimer = null;

  turnRollCount++;
  updateStatusBadges();
  saveState();

  const face = DIE_FACES[getRandomInt(DIE_FACES.length)];
  const isChaoticOverride = chaoticAetherActive && face.id === "blank";
  const effectiveId = isChaoticOverride ? "chaos" : face.id;
  const effectiveTone = isChaoticOverride ? "chaos" : face.tone;
  const effectiveLabel = isChaoticOverride ? "Chaos! (Chaotic Aether)" : face.label;

  const spinsX = 2 + getRandomInt(2);
  const spinsY = 2 + getRandomInt(2);
  const baseX = Math.ceil(dieRotX / 360) * 360;
  const baseY = Math.ceil(dieRotY / 360) * 360;

  dieRotX = baseX + spinsX * 360 + face.x;
  dieRotY = baseY + spinsY * 360 + face.y;

  diceResult.textContent = "Rolling…";
  diceResult.classList.remove("is-planeswalk", "is-chaos", "is-blank");
  diceSubnote.classList.add("hidden");
  diceActions.classList.add("hidden");
  diceActions.replaceChildren();

  const wasHidden = diceOverlay.classList.contains("hidden");
  diceOverlay.classList.remove("hidden");
  if (wasHidden) {
    void diceCube.offsetWidth;
  }

  diceCube.style.transform = `rotateX(${dieRotX}deg) rotateY(${dieRotY}deg)`;

  dieResultTimer = setTimeout(() => {
    dieResultTimer = null;
    diceResult.textContent = effectiveLabel;
    diceResult.classList.add(`is-${effectiveTone}`);

    if (navigator.vibrate) {
      navigator.vibrate(effectiveId === "blank" ? 20 : [25, 40, 40]);
    }

    const { notes, actions } = buildDiePostActions(effectiveId);

    if (notes.length > 0) {
      diceSubnote.textContent = notes.join(" • ");
      diceSubnote.classList.remove("hidden");
    }

    if (actions.length > 0) {
      const frag = document.createDocumentFragment();
      for (const action of actions) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = action.className;
        btn.textContent = action.label;
        btn.addEventListener("click", action.onClick);
        frag.appendChild(btn);
      }
      diceActions.replaceChildren(frag);
      diceActions.classList.remove("hidden");
    }

    const hideDelay =
      actions.length > 0
        ? DIE_HIDE_DELAY_ACTION
        : effectiveId === "blank"
          ? DIE_HIDE_DELAY_BLANK
          : DIE_HIDE_DELAY_SPECIAL;
    dieHideTimer = setTimeout(hideDieOverlay, hideDelay);
  }, DIE_ROLL_DURATION);
}

function clearPendingTap() {
  clearTimeout(tapTimer);
  tapTimer = null;
  isSecondTap = false;
}

function clearPressTimers() {
  clearTimeout(pressTimer);
  clearTimeout(indicatorTimer);
  pressTimer = null;
  indicatorTimer = null;
  holdIndicator.classList.add("hidden");
}

function cancelActivePress() {
  activePointerId = null;
  clearPressTimers();
}

function handleSingleTap(tapX) {
  const isLeftSide = tapX < cardContainer.clientWidth / 2;
  if (isLeftSide) {
    previousCard();
  } else {
    requestAdvanceCard();
  }
}

async function requestWakeLock() {
  if (!("wakeLock" in navigator) || document.visibilityState !== "visible" || wakeLock) {
    return;
  }

  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => {
      wakeLock = null;
    });
  } catch {
    // Ignore unsupported or battery-saver rejections
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    void requestWakeLock();
  }
});

window.addEventListener("resize", () => {
  if (isZoomed) {
    applyZoomTransform();
  }
});

// Pointer events handle both touch (Android) and mouse clicks cleanly
cardContainer.addEventListener("pointerdown", (e) => {
  if (isOverlayOpen() || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) {
    return;
  }

  void requestWakeLock();
  clearPressTimers();

  if (tapTimer && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) <= DOUBLE_TAP_DISTANCE) {
    clearTimeout(tapTimer);
    tapTimer = null;
    isSecondTap = true;
  } else {
    isSecondTap = false;
  }

  activePointerId = e.pointerId;
  pressStartX = e.clientX;
  pressStartY = e.clientY;
  longPressTriggered = false;

  indicatorTimer = setTimeout(() => {
    holdIndicator.classList.remove("hidden");
  }, HOLD_INDICATOR_DELAY);

  pressTimer = setTimeout(() => {
    longPressTriggered = true;
    cancelActivePress();
    openDiscardModal();
  }, LONG_PRESS_DURATION);
});

cardContainer.addEventListener("pointermove", (e) => {
  if (e.pointerId !== activePointerId) {
    return;
  }

  if (Math.hypot(e.clientX - pressStartX, e.clientY - pressStartY) > MOVE_CANCEL_THRESHOLD) {
    clearPendingTap();
    cancelActivePress();
  }
});

cardContainer.addEventListener("pointerup", (e) => {
  if (e.pointerId !== activePointerId || isOverlayOpen()) {
    return;
  }

  cancelActivePress();

  if (longPressTriggered) {
    clearPendingTap();
    return;
  }

  if (isSecondTap) {
    clearPendingTap();
    toggleZoom(e.clientX);
    return;
  }

  lastTapX = e.clientX;
  lastTapY = e.clientY;
  tapTimer = setTimeout(() => {
    tapTimer = null;
    handleSingleTap(lastTapX);
  }, DOUBLE_TAP_DELAY);
});

cardContainer.addEventListener("pointercancel", (e) => {
  if (e.pointerId === activePointerId) {
    clearPendingTap();
    cancelActivePress();
  }
});

cardContainer.addEventListener("pointerleave", (e) => {
  if (e.pointerId === activePointerId) {
    clearPendingTap();
    cancelActivePress();
  }
});

// Prevent mobile browsers from opening a context menu during a 3s hold
cardContainer.addEventListener("contextmenu", (e) => {
  e.preventDefault();
});

// HUD badge interactions
chaoticAetherBadge.addEventListener("click", () => {
  chaoticAetherActive = false;
  saveState();
  updateStatusBadges();
  showToast("Chaotic Aether cleared");
});

turnDirectionBadge.addEventListener("click", () => {
  turnDirection = turnDirection === "cw" ? "ccw" : "cw";
  turnDirectionSeen = true;
  saveState();
  updateStatusBadges();
  showToast(
    turnDirection === "ccw" ? "Turn Order: ↺ Counterclockwise" : "Turn Order: ↻ Clockwise"
  );
});

// Reset turn planar die roll cost
rollCostBtn.addEventListener("click", () => {
  if (turnRollCount === 0) {
    showToast("First planar die roll each turn is Free");
    return;
  }
  turnRollCount = 0;
  saveState();
  updateStatusBadges();
  showToast("Next Turn — Die Roll Reset to Free");
});

// Roll the 3D Planar Die
rollDieBtn.addEventListener("click", rollPlanarDie);

// Open Main Menu from HUD
menuBtn.addEventListener("click", openMainMenu);

// Resume current game from Main Menu
continueBtn.addEventListener("click", () => {
  void requestWakeLock();
  closeMainMenu();
});

// Start a brand-new 40-card selection from Main Menu
menuNewDeckBtn.addEventListener("click", () => {
  if (
    hasActiveGame &&
    (isFaceUp || discardPile.length > 0) &&
    !confirm("Build a brand-new 40-card deck (36 Planes, 4 Phenomena)? Current progress will be replaced.")
  ) {
    return;
  }

  void requestWakeLock();
  buildNewDeck();
  closeMainMenu();
});

// Open Discard Pile Modal from Main Menu
menuDiscardBtn.addEventListener("click", openDiscardModal);

// Close Discard Pile Modal
closeModalBtn.addEventListener("click", () => {
  discardModal.classList.add("hidden");
});

// Close Card Action Modal
actionModalCloseBtn.addEventListener("click", closeActionModal);

// Close Inspect Lightbox
inspectCloseBtn.addEventListener("click", closeInspectModal);
inspectModal.addEventListener("click", (e) => {
  if (e.target === inspectModal) {
    closeInspectModal();
  }
});

// Planeswalk-Away Confirmation Modal buttons
leaveCancelBtn.addEventListener("click", closeLeaveModal);
leaveConfirmBtn.addEventListener("click", () => {
  const cb = pendingLeaveConfirm;
  closeLeaveModal();
  if (cb) {
    cb();
  }
});

function updateOfflineStatus({ cached, total, done, stopped }) {
  offlineCacheDone = Boolean(done);
  const label = offlineCacheDone
    ? "Offline Ready"
    : stopped
      ? `Offline ${cached}/${total}`
      : `Caching ${cached}/${total}`;

  for (const btn of [offlineStatusBtn, menuOfflineStatusBtn]) {
    btn.hidden = false;
    btn.textContent = label;
    btn.classList.remove("is-ready", "is-warning");
    if (offlineCacheDone) {
      btn.classList.add("is-ready");
    } else if (stopped) {
      btn.classList.add("is-warning");
    }
  }
}

function registerOfflineSupport() {
  if (!("serviceWorker" in navigator) || !window.isSecureContext || location.protocol === "file:") {
    return;
  }

  // Automatically reload once when a newly deployed service worker takes over an existing session
  const hadController = Boolean(navigator.serviceWorker.controller);
  let hasReloadedForUpdate = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadController && !hasReloadedForUpdate) {
      hasReloadedForUpdate = true;
      window.location.reload();
    }
  });

  const postToWorker = (type) => {
    navigator.serviceWorker.ready
      .then((registration) => {
        registration.active?.postMessage({ type });
      })
      .catch(() => {});
  };

  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data?.type === "CACHE_PROGRESS") {
      updateOfflineStatus(event.data);
    }
  });

  for (const btn of [offlineStatusBtn, menuOfflineStatusBtn]) {
    btn.addEventListener("click", () => {
      if (!offlineCacheDone) {
        postToWorker("PRECACHE_CARDS");
      }
    });
  }

  navigator.serviceWorker
    .register("./sw.js")
    .then((registration) => {
      registration.update().catch(() => {});
      postToWorker("CHECK_CACHE_STATUS");
      postToWorker("PRECACHE_CARDS");
    })
    .catch(() => {});

  window.addEventListener("online", () => {
    if (!offlineCacheDone) {
      postToWorker("PRECACHE_CARDS");
    }
  });
}

// Initialize on page load
cardBackImage.src = CARD_BACK_SRC;
if (loadState()) {
  hasActiveGame = true;
  updateUI();
} else {
  hasActiveGame = false;
  buildNewDeck({ persist: false });
}
openMainMenu();
registerOfflineSupport();
void requestWakeLock();
