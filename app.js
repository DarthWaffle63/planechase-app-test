const CARD_BACK_SRC = "OPCA_Cards/card_back.png";
const LONG_PRESS_DURATION = 3000; // 3 seconds in milliseconds

let deck = [];
let discardPile = [];
let currentIndex = 0;
let isFaceUp = false;

// Cache of preloaded Image objects so mobile browser keeps them decoded in RAM
const imageCache = new Map();

// Long-press state tracking
let pressTimer = null;
let indicatorTimer = null;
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

// Preload and decode a single image into memory
function preloadImage(src) {
  if (imageCache.has(src)) return;

  const img = new Image();
  img.src = src;
  imageCache.set(src, img);

  // Force browser to decode PNG off the main thread so swapping is instantaneous
  if (img.decode) {
    img.decode().catch(() => {});
  }
}

// Prioritize upcoming cards first, then steadily cache the rest of the deck
function preloadDeckAhead() {
  // Immediately preload the current card and the next 4 cards
  for (let i = 0; i < 5; i++) {
    const idx = (currentIndex + i) % deck.length;
    if (deck[idx]) {
      preloadImage(deck[idx].img);
    }
  }

  // Gradually preload the remaining cards in the background
  deck.forEach((card, i) => {
    setTimeout(() => {
      preloadImage(card.img);
    }, i * 150);
  });
}

// Build a 40-card deck: 36 Planes + 4 Phenomena
function buildNewDeck() {
  const planes = ALL_CARDS.filter(card => card.type === "Plane");
  const phenomena = ALL_CARDS.filter(card => card.type === "Phenomenon");

  const selectedPlanes = shuffle(planes).slice(0, 36);
  const selectedPhenomena = shuffle(phenomena).slice(0, 4);

  deck = shuffle([...selectedPlanes, ...selectedPhenomena]);
  discardPile = [];
  currentIndex = 0;
  isFaceUp = false;

  preloadDeckAhead();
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

  // Keep the next few cards preloaded as we move through the deck
  for (let i = 1; i <= 3; i++) {
    const nextIdx = (currentIndex + i) % deck.length;
    if (deck[nextIdx]) {
      preloadImage(deck[nextIdx].img);
    }
  }
}

function advanceCard() {
  if (!isFaceUp) {
    isFaceUp = true;
    updateUI();
    return;
  }

  discardPile.push(deck[currentIndex]);
  currentIndex++;

  // If all 40 cards have been used, reshuffle the discard pile into a new deck
  if (currentIndex >= deck.length) {
    deck = shuffle(discardPile);
    discardPile = [];
    currentIndex = 0;
  }

  isFaceUp = true;
  updateUI();
}

function openDiscardModal() {
  discardTitle.textContent = `Discard Pile (${discardPile.length})`;
  discardGrid.innerHTML = "";

  if (discardPile.length === 0) {
    discardGrid.innerHTML = "<p style='color:#999;'>Discard pile is empty.</p>";
  } else {
    [...discardPile].reverse().forEach((card, index) => {
      const item = document.createElement("div");
      item.className = "discard-item";

      const img = document.createElement("img");
      img.src = card.img;
      img.alt = card.name;
      img.loading = "lazy";

      const label = document.createElement("span");
      label.textContent = `#${discardPile.length - index}: ${card.name}`;

      item.appendChild(img);
      item.appendChild(label);
      discardGrid.appendChild(item);
    });
  }

  discardModal.classList.remove("hidden");
}

function clearPressTimers() {
  clearTimeout(pressTimer);
  clearTimeout(indicatorTimer);
  holdIndicator.classList.add("hidden");
}

// Pointer events handle both touch (Android) and mouse clicks cleanly
cardContainer.addEventListener("pointerdown", (e) => {
  if (e.target.closest("button") || !discardModal.classList.contains("hidden")) {
    return;
  }

  longPressTriggered = false;

  indicatorTimer = setTimeout(() => {
    holdIndicator.classList.remove("hidden");
  }, 400);

  pressTimer = setTimeout(() => {
    longPressTriggered = true;
    holdIndicator.classList.add("hidden");
    openDiscardModal();
  }, LONG_PRESS_DURATION);
});

cardContainer.addEventListener("pointerup", (e) => {
  if (e.target.closest("button") || !discardModal.classList.contains("hidden")) {
    return;
  }

  clearPressTimers();

  if (!longPressTriggered) {
    advanceCard();
  }
});

cardContainer.addEventListener("pointercancel", clearPressTimers);
cardContainer.addEventListener("pointerleave", clearPressTimers);

// Start a brand-new 40-card selection
newDeckBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  if (confirm("Build a brand-new 40-card deck (36 Planes, 4 Phenomena)?")) {
    buildNewDeck();
  }
});

// Close Discard Pile Modal and return to deck
closeModalBtn.addEventListener("click", () => {
  discardModal.classList.add("hidden");
});

// Initialize on page load
preloadImage(CARD_BACK_SRC);
buildNewDeck();