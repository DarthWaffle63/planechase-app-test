const CARD_BACK_SRC = "OPCA_Cards/card_back.png";

let deck = [];
let discardPile = [];
let currentIndex = 0;
let isFaceUp = false;

// DOM Elements
const activeCardImg = document.getElementById("active-card");
const cardContainer = document.getElementById("card-container");
const deckCounter = document.getElementById("deck-counter");
const cardStatus = document.getElementById("card-status");
const discardBtn = document.getElementById("discard-btn");
const newDeckBtn = document.getElementById("new-deck-btn");
const discardModal = document.getElementById("discard-modal");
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

// Build a 40-card deck: 36 Planes + 4 Phenomena
function buildNewDeck() {
  const planes = ALL_CARDS.filter(card => card.type === "Plane");
  const phenomena = ALL_CARDS.filter(card => card.type === "Phenomenon");

  const selectedPlanes = shuffle(planes).slice(0, 36);
  const selectedPhenomena = shuffle(phenomena).slice(0, 4);

  deck = shuffle([...selectedPlanes, ...selectedPhenomena]);
  discardPile = [];
  currentIndex = 0;
  isFaceUp = false; // Starts face-down at the beginning of a new game

  updateUI();
}

function updateUI() {
  const currentCard = deck[currentIndex];
  const remaining = deck.length - currentIndex;

  deckCounter.textContent = `Remaining: ${remaining} / ${deck.length}`;
  discardBtn.textContent = `Discard (${discardPile.length})`;

  if (isFaceUp) {
    activeCardImg.src = currentCard.img;
    activeCardImg.alt = currentCard.name;
    cardStatus.textContent = `${currentCard.name} (${currentCard.type})`;
  } else {
    activeCardImg.src = CARD_BACK_SRC;
    activeCardImg.alt = "Face-down Planechase Card";
    cardStatus.textContent = "Tap card to reveal";
  }
}

// Tap card/screen area: reveal first card if face-down, otherwise discard and show next card
cardContainer.addEventListener("click", () => {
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
});

// Start a brand-new 40-card selection
newDeckBtn.addEventListener("click", () => {
  if (confirm("Build a brand-new 40-card deck (36 Planes, 4 Phenomena)?")) {
    buildNewDeck();
  }
});

// Open Discard Pile Modal (most recent discard shown first)
discardBtn.addEventListener("click", () => {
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
});

closeModalBtn.addEventListener("click", () => {
  discardModal.classList.add("hidden");
});

// Initialize on page load
buildNewDeck();