const CARD_BACK_SRC = "OPCA_Cards/card_back.png?v=11";
const STORAGE_KEY = "planechase-deck-state-v1";
const LONG_PRESS_DURATION = 3000; // 3 seconds in milliseconds
const HOLD_INDICATOR_DELAY = 400;
const MOVE_CANCEL_THRESHOLD = 12; // px movement allowed before canceling a tap/hold
const DOUBLE_TAP_DELAY = 250; // ms window for double-tap zoom
const DOUBLE_TAP_DISTANCE = 36; // px distance allowed between double-tap taps
const CARD_ASPECT_RATIO = 1490 / 1040; // Landscape-rotated Planechase card ratio
const PRELOAD_AHEAD = 4;
const MAX_IMAGE_CACHE = 8;
const TOAST_DURATION = 1800;
const DIE_ROLL_DURATION = 900;
const DIE_HIDE_DELAY_BLANK = 2400;
const DIE_HIDE_DELAY_SPECIAL = 3400;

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

let deck = [];
let discardPile = [];
let currentIndex = 0;
let isFaceUp = false;
let hasActiveGame = false;
let isZoomed = false;

// Tracks discard pile mutations so the modal only rebuilds when needed
let discardVersion = 0;
let renderedDiscardVersion = -1;

// Bounded LRU cache of preloaded Image objects to keep upcoming cards decoded without exhausting mobile RAM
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

// Track whether offline precaching is complete
let offlineCacheDone = false;

// DOM Elements
const activeCardImg = document.getElementById("active-card");
const cardStage = document.getElementById("card-stage");
const cardContainer = document.getElementById("card-container");
const deckCounter = document.getElementById("deck-counter");
const offlineStatusBtn = document.getElementById("offline-status");
const menuBtn = document.getElementById("menu-btn");
const holdIndicator = document.getElementById("hold-indicator");
const toastIndicator = document.getElementById("toast-indicator");
const rollDieBtn = document.getElementById("roll-die-btn");
const diceOverlay = document.getElementById("dice-overlay");
const diceCube = document.getElementById("dice-cube");
const diceResult = document.getElementById("dice-result");
const mainMenu = document.getElementById("main-menu");
const continueBtn = document.getElementById("continue-btn");
const menuNewDeckBtn = document.getElementById("menu-new-deck-btn");
const menuDiscardBtn = document.getElementById("menu-discard-btn");
const menuOfflineStatusBtn = document.getElementById("menu-offline-status");
const discardModal = document.getElementById("discard-modal");
const discardTitle = document.getElementById("discard-title");
const closeModalBtn = document.getElementById("close-modal-btn");
const discardGrid = document.getElementById("discard-grid");

// Fisher-Yates Shuffle
function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function saveState() {
  try {
    const payload = {
      deckIds: deck.map((card) => card.id),
      discardIds: discardPile.map((card) => card.id),
      currentIndex,
      isFaceUp,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors (private mode or quota)
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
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

    const restoredDeck = parsed.deckIds.map((id) => CARD_BY_ID.get(id));
    const restoredDiscard = parsed.discardIds.map((id) => CARD_BY_ID.get(id));
    if (restoredDeck.some((card) => !card) || restoredDiscard.some((card) => !card)) {
      return false;
    }

    deck = restoredDeck;
    discardPile = restoredDiscard;
    discardVersion++;
    currentIndex = parsed.currentIndex;
    isFaceUp = Boolean(parsed.isFaceUp);
    return true;
  } catch {
    return false;
  }
}

// Preload and decode a single card image with bounded LRU eviction
function preloadImage(src) {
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

  // Force browser to decode PNG/WebP off the main thread so swapping is instantaneous
  if (img.decode) {
    img.decode().catch(() => {});
  }

  if (imageCache.size > MAX_IMAGE_CACHE) {
    const oldestKey = imageCache.keys().next().value;
    imageCache.delete(oldestKey);
  }
}

// Preload the current card and upcoming cards in the deck
function preloadUpcoming(count = PRELOAD_AHEAD) {
  const limit = Math.min(count + 1, deck.length);
  for (let i = 0; i < limit; i++) {
    const idx = (currentIndex + i) % deck.length;
    preloadImage(deck[idx].img);
  }
}

function applyZoomTransform() {
  if (!isZoomed) {
    cardStage.style.transform = "";
    return;
  }

  const vw = cardContainer.clientWidth || window.innerWidth;
  const vh = cardContainer.clientHeight || window.innerHeight;
  const cardH = Math.min(vh, vw / CARD_ASPECT_RATIO);
  const cardW = cardH * CARD_ASPECT_RATIO;

  // Rules text box spans ~84% of card width and ~30% of card height, centered ~28% below card center
  const scale = Math.min((vw * 0.94) / (cardW * 0.84), (vh * 0.84) / (cardH * 0.3), 2.4);
  const offsetY = -0.28 * cardH * scale + 10;
  cardStage.style.transform = `translateY(${offsetY.toFixed(1)}px) scale(${scale.toFixed(3)})`;
}

function setZoomed(zoomed) {
  isZoomed = Boolean(zoomed) && isFaceUp;
  applyZoomTransform();
}

function toggleZoom() {
  if (!isFaceUp) {
    return;
  }
  setZoomed(!isZoomed);
}

// Build a 40-card deck: 36 Planes + 4 Phenomena
function buildNewDeck({ persist = true } = {}) {
  const selectedPlanes = shuffle(PLANES).slice(0, 36);
  const selectedPhenomena = shuffle(PHENOMENA).slice(0, 4);

  deck = shuffle([...selectedPlanes, ...selectedPhenomena]);
  discardPile = [];
  discardVersion++;
  currentIndex = 0;
  isFaceUp = false;
  hideToast();
  hideDieOverlay();
  setZoomed(false);

  if (persist) {
    hasActiveGame = true;
    saveState();
  }
  updateUI();
}

function updateMenuUI() {
  menuDiscardBtn.textContent = `Discard Pile (${discardPile.length})`;

  if (hasActiveGame && deck.length > 0) {
    const remaining = deck.length - currentIndex;
    continueBtn.hidden = false;
    continueBtn.textContent = `Continue Game (${remaining} / ${deck.length})`;
  } else {
    continueBtn.hidden = true;
  }
}

function openMainMenu() {
  clearPendingTap();
  cancelActivePress();
  hideToast();
  hideDieOverlay();
  setZoomed(false);
  updateMenuUI();
  mainMenu.classList.remove("hidden");
}

function closeMainMenu() {
  mainMenu.classList.add("hidden");
}

function updateUI() {
  const currentCard = deck[currentIndex];
  const remaining = deck.length - currentIndex;

  deckCounter.textContent = `${remaining} / ${deck.length}`;

  if (isFaceUp) {
    activeCardImg.src = currentCard.img;
    activeCardImg.alt = currentCard.name;
  } else {
    activeCardImg.src = CARD_BACK_SRC;
    activeCardImg.alt = "Face-down Planechase Card";
  }

  updateMenuUI();
  preloadUpcoming();
}

function advanceCard() {
  setZoomed(false);
  hideToast();
  hideDieOverlay();

  if (!isFaceUp) {
    isFaceUp = true;
    saveState();
    updateUI();
    return;
  }

  const lastCard = deck[currentIndex];
  discardPile.push(lastCard);
  discardVersion++;
  currentIndex++;

  // If all 40 cards have been used, reshuffle and reuse the same deck face-down
  if (currentIndex >= deck.length) {
    deck = shuffle(discardPile);
    if (deck.length > 1 && deck[0].id === lastCard.id) {
      const swapIdx = 1 + Math.floor(Math.random() * (deck.length - 1));
      [deck[0], deck[swapIdx]] = [deck[swapIdx], deck[0]];
    }
    discardPile = [];
    discardVersion++;
    currentIndex = 0;
    isFaceUp = false;
    showToast("Deck Reshuffled");
  } else {
    isFaceUp = true;
  }

  saveState();
  updateUI();
}

function previousCard() {
  if (!isFaceUp) {
    return;
  }

  setZoomed(false);
  hideDieOverlay();

  if (currentIndex > 0) {
    currentIndex--;
    discardPile.pop();
    discardVersion++;
    isFaceUp = true;
  } else {
    isFaceUp = false;
  }

  saveState();
  updateUI();
}

function isOverlayOpen() {
  return !discardModal.classList.contains("hidden") || !mainMenu.classList.contains("hidden");
}

function openDiscardModal() {
  clearPendingTap();
  hideToast();
  hideDieOverlay();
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

function hideDieOverlay() {
  clearTimeout(dieResultTimer);
  clearTimeout(dieHideTimer);
  dieResultTimer = null;
  dieHideTimer = null;
  diceOverlay.classList.add("hidden");
}

function getRandomFaceIndex() {
  if (window.crypto && window.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return Math.floor((arr[0] / 4294967296) * DIE_FACES.length);
  }
  return Math.floor(Math.random() * DIE_FACES.length);
}

function rollPlanarDie() {
  if (isOverlayOpen()) {
    return;
  }

  void requestWakeLock();
  hideToast();
  clearTimeout(dieResultTimer);
  clearTimeout(dieHideTimer);
  dieResultTimer = null;
  dieHideTimer = null;

  const face = DIE_FACES[getRandomFaceIndex()];
  const spinsX = 2 + Math.floor(Math.random() * 2);
  const spinsY = 2 + Math.floor(Math.random() * 2);
  const baseX = Math.ceil(dieRotX / 360) * 360;
  const baseY = Math.ceil(dieRotY / 360) * 360;

  dieRotX = baseX + spinsX * 360 + face.x;
  dieRotY = baseY + spinsY * 360 + face.y;

  diceResult.textContent = "Rolling…";
  diceResult.classList.remove("is-planeswalk", "is-chaos", "is-blank");

  const wasHidden = diceOverlay.classList.contains("hidden");
  diceOverlay.classList.remove("hidden");
  if (wasHidden) {
    // Force layout flush so the CSS 3D transform transition runs on the first roll
    void diceCube.offsetWidth;
  }

  diceCube.style.transform = `rotateX(${dieRotX}deg) rotateY(${dieRotY}deg)`;

  dieResultTimer = setTimeout(() => {
    dieResultTimer = null;
    diceResult.textContent = face.label;
    diceResult.classList.add(`is-${face.tone}`);

    if (navigator.vibrate) {
      navigator.vibrate(face.id === "blank" ? 20 : [25, 40, 40]);
    }

    const hideDelay = face.id === "blank" ? DIE_HIDE_DELAY_BLANK : DIE_HIDE_DELAY_SPECIAL;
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
    advanceCard();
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
    toggleZoom();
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

// Close Discard Pile Modal and return to previous view (Menu or Play Area)
closeModalBtn.addEventListener("click", () => {
  discardModal.classList.add("hidden");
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
    .then(() => {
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
