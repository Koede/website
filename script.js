// ---------------------------------------------------------------------------
// Past Lives — personality data
//
// This array is the single source of truth for the page. To add a new
// personality, copy one object below and edit its fields. Cards are shown in
// the order they appear here (oldest year first). Each entry supports:
//   year        – the year/era label shown in the badge
//   emoji        – a single emoji used as the card's visual identity
//   title        – a short name for that version of you
//   description  – a paragraph about who you were that year
//   tags         – an array of short trait/keyword chips
// ---------------------------------------------------------------------------
const personalities = [
  {
    year: "2021",
    emoji: "🛠️",
    title: "The Homeowner-Architect",
    description:
      "Newly settled into the house, I spent the year tinkering. Weekends meant " +
      "rearranging furniture, sketching little floor-plan tweaks, and chasing one " +
      "small upgrade after another — a shelf here, a better light there. Every " +
      "room was a project waiting to be improved.",
    tags: ["furniture", "home upgrades", "tinkering", "DIY"],
  },
  {
    year: "2022",
    emoji: "🌱",
    title: "The Outdoor Enthusiast",
    description:
      "Placeholder — swap this for your own memory. This was the year I traded the " +
      "toolbox for trailheads, kept a water bottle permanently by the door, and " +
      "called every weekend an excuse to get outside.",
    tags: ["hiking", "fresh air", "weekend trips"],
  },
  {
    year: "2023",
    emoji: "📚",
    title: "The Perpetual Student",
    description:
      "Placeholder — make it yours. I fell down rabbit holes for fun this year, " +
      "stacking books I half-finished and signing up for courses just to see how " +
      "things worked under the hood.",
    tags: ["reading", "curiosity", "learning"],
  },
  {
    year: "2024",
    emoji: "🍳",
    title: "The Home Cook",
    description:
      "Placeholder — edit freely. The kitchen became the center of gravity. I " +
      "collected recipes, befriended the farmers market, and measured a good week " +
      "by how many meals I made from scratch.",
    tags: ["cooking", "recipes", "hosting"],
  },
];

// ---------------------------------------------------------------------------
// Render the cards into the deck.
// ---------------------------------------------------------------------------
function createCard(person) {
  const card = document.createElement("article");
  card.className = "card";

  const head = document.createElement("div");
  head.className = "card-head";

  const emoji = document.createElement("span");
  emoji.className = "card-emoji";
  emoji.setAttribute("role", "img");
  emoji.setAttribute("aria-label", person.title);
  emoji.textContent = person.emoji;

  const year = document.createElement("span");
  year.className = "card-year";
  year.textContent = person.year;

  head.append(emoji, year);

  const title = document.createElement("h2");
  title.className = "card-title";
  title.textContent = person.title;

  const desc = document.createElement("p");
  desc.className = "card-desc";
  desc.textContent = person.description;

  const tags = document.createElement("ul");
  tags.className = "card-tags";
  person.tags.forEach((tag) => {
    const li = document.createElement("li");
    li.textContent = tag;
    tags.append(li);
  });

  card.append(head, title, desc, tags);
  return card;
}

const deck = document.getElementById("deck");
const fragment = document.createDocumentFragment();
personalities.forEach((person) => fragment.append(createCard(person)));
deck.append(fragment);

// ---------------------------------------------------------------------------
// Reveal cards as they scroll into view (respects reduced-motion via CSS).
// ---------------------------------------------------------------------------
const cards = deck.querySelectorAll(".card");

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15, rootMargin: "0px 0px -10% 0px" }
  );
  cards.forEach((card) => observer.observe(card));
} else {
  // Fallback: just show everything.
  cards.forEach((card) => card.classList.add("is-visible"));
}
