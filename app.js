const CARD_BACK_SRC = "OPCA_Cards/card_back.png";
const LONG_PRESS_DURATION = 3000; // 3 seconds in milliseconds
const HOLD_INDICATOR_DELAY = 400;
const MOVE_CANCEL_THRESHOLD = 12; // px movement allowed before canceling a tap/hold
const PRELOAD_AHEAD = 4;
const MAX_IMAGE_CACHE = 8;

const PLANES = ALL_CARDS.filter((card) => card.type === "Plane");
const PHENOMENA = ALL_CARDS.filter((card) => card.type === "Phenomenon");

let deck = [];
let discardPile = [];
let currentIndex = 0;
let isFaceUp = false;

// Tracks discard pile mutations so the modal only rebuilds when needed
let discardVersion = 0;
let renderedDiscardVersion = -1;

// Bounded LRU cache of preloaded Image objects to keep upcoming cards decoded without exhausting mobile RAM
const imageCache = new Map();
const cardBackImage = new Image();

// Pointer / long-press state tracking
let pressTimer = null;
let indicatorTimer = null;
let activePointerId = null;
let pressStartX = 0;
let pressStartY = 0;
let longPressTriggered = false;

// DOM Elements
const activeCardImg = document.getElementById("active-card");
const cardContainer = document.getElementById("card-container");
const deckCounter = document.getElementById("deck-counter");
const cardStatus = document.getElementById("card-status");
const newDeckBtn = document.getElementById("new-deck-btn");
const holdIndicator = document.getElementById("hold-indicator");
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

  // Force browser to decode PNG off the main thread so swapping is instantaneous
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

// Build a 40-card deck: 36 Planes + 4 Phenomena
function buildNewDeck() {
  const selectedPlanes = shuffle(PLANES).slice(0, 36);
  const selectedPhenomena = shuffle(PHENOMENA).slice(0, 4);

  deck = shuffle([...selectedPlanes, ...selectedPhenomena]);
  discardPile = [];
  discardVersion++;
  currentIndex = 0;
  isFaceUp = false;

  updateUI();
}

function updateUI() {
  const currentCard = deck[currentIndex];
  const remaining = deck.length - currentIndex;

  deckCounter.textContent = `${remaining} / ${deck.length}`;

  if (isFaceUp) {
    activeCardImg.src = currentCard.img;
    activeCardImg.alt = currentCard.name;
    cardStatus.textContent = `${currentCard.name} (${currentCard.type})`;
  } else {
    activeCardImg.src = CARD_BACK_SRC;
    activeCardImg.alt = "Face-down Planechase Card";
    cardStatus.textContent = "Tap to reveal • Hold 3s for Discard";
  }

  preloadUpcoming();
}

function advanceCard() {
  if (!isFaceUp) {
    isFaceUp = true;
    updateUI();
    return;
  }

  discardPile.push(deck[currentIndex]);
  discardVersion++;
  currentIndex++;

  // If all 40 cards have been used, reshuffle the discard pile into a new deck
  if (currentIndex >= deck.length) {
    deck = shuffle(discardPile);
    discardPile = [];
    discardVersion++;
    currentIndex = 0;
  }

  isFaceUp = true;
  updateUI();
}

function isModalOpen() {
  return !discardModal.classList.contains("hidden");
}

function openDiscardModal() {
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

// Pointer events handle both touch (Android) and mouse clicks cleanly
cardContainer.addEventListener("pointerdown", (e) => {
  if (isModalOpen() || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) {
    return;
  }

  clearPressTimers();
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
    cancelActivePress();
  }
});

cardContainer.addEventListener("pointerup", (e) => {
  if (e.pointerId !== activePointerId || isModalOpen()) {
    return;
  }

  cancelActivePress();

  if (!longPressTriggered) {
    advanceCard();
  }
});

cardContainer.addEventListener("pointercancel", (e) => {
  if (e.pointerId === activePointerId) {
    cancelActivePress();
  }
});

cardContainer.addEventListener("pointerleave", (e) => {
  if (e.pointerId === activePointerId) {
    cancelActivePress();
  }
});

// Prevent mobile browsers from opening a context menu during a 3s hold
cardContainer.addEventListener("contextmenu", (e) => {
  e.preventDefault();
});

// Start a brand-new 40-card selection
newDeckBtn.addEventListener("click", () => {
  if (confirm("Build a brand-new 40-card deck (36 Planes, 4 Phenomena)?")) {
    buildNewDeck();
  }
});

// Close Discard Pile Modal and return to deck
closeModalBtn.addEventListener("click", () => {
  discardModal.classList.add("hidden");
});

function registerOfflineSupport() {
  if (!("serviceWorker" in navigator) || !window.isSecureContext || location.protocol === "file:") {
    return;
  }

  const triggerCardPrecache = () => {
    navigator.serviceWorker.ready
      .then((registration) => {
        registration.active?.postMessage({ type: "PRECACHE_CARDS" });
      })
      .catch(() => {});
  };

  navigator.serviceWorker
    .register("./sw.js")
    .then(triggerCardPrecache)
    .catch(() => {});

  window.addEventListener("online", triggerCardPrecache);
}

// Initialize on page load
cardBackImage.src = CARD_BACK_SRC;
buildNewDeck();
registerOfflineSupport();
