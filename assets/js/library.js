// Search, filter chips and book finder for /books/ (books/index.html).
// Everything is already in the HTML; this shows or hides it to match the URL:
// ?q=<text>&path=<path slug> for the library, ?goal=<path slug>&focus=<book slug> for the finder.
(() => {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];

  const search = $("#library-search");
  const count = $("[data-library-count]");
  const empty = $("[data-library-empty]");
  const chips = $$("[data-filter-path]");
  const goals = $$("[data-finder-goals] input");
  const focusGroups = $$("[data-finder-goal]");
  const results = $$("[data-finder-result]");
  const status = $("[data-finder-status]");
  const reset = $("[data-finder-reset]");

  const normalize = (text) =>
    text
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const cards = $$("[data-library-book]").map((el) => ({
    el,
    paths: el.dataset.paths.split(" "),
    text: normalize(el.dataset.search),
  }));

  // Only real changes, so screen readers do not hear the same message twice.
  const setText = (el, text) => {
    if (el.textContent !== text) el.textContent = text;
  };

  let url = new URL(location.href);

  function renderLibrary() {
    const query = url.searchParams.get("q") ?? "";
    const wanted = url.searchParams.get("path");
    const path = chips.some((chip) => chip.dataset.filterPath === wanted) ? wanted : "";
    const words = normalize(query).split(" ");

    if (search.value !== query) search.value = query;
    for (const chip of chips) chip.setAttribute("aria-pressed", String(chip.dataset.filterPath === path));
    for (const card of cards)
      card.el.hidden = !((!path || card.paths.includes(path)) && words.every((word) => card.text.includes(word)));

    const shown = cards.filter((card) => !card.el.hidden).length;
    empty.hidden = shown > 0;
    setText(count, shown === cards.length ? `${shown} books` : `${shown} of ${cards.length} books`);
  }

  function renderFinder() {
    const goal = url.searchParams.get("goal");
    const focus = url.searchParams.get("focus");

    for (const input of goals) input.checked = input.value === goal;
    for (const group of focusGroups) {
      group.hidden = group.dataset.finderGoal !== goal;
      for (const input of group.querySelectorAll("input")) input.checked = !group.hidden && input.value === focus;
    }
    for (const result of results) result.hidden = result.dataset.goal !== goal || result.dataset.focus !== focus;
    reset.hidden = !goals.some((input) => input.checked);

    const result = results.find((el) => !el.hidden);
    const part = (name) => result.querySelector(`[data-result-${name}]`).textContent;
    setText(status, result ? `Recommended: ${part("title")} by ${part("author")}` : "");
  }

  function render() {
    renderLibrary();
    renderFinder();
  }

  // Sets the given params (an empty value removes one), keeps all others, and re-renders.
  function update(method, params) {
    const next = new URL(url);
    for (const [key, value] of Object.entries(params)) {
      if (value) next.searchParams.set(key, value);
      else next.searchParams.delete(key);
    }
    if (next.href === url.href) return;
    url = next;
    try {
      history[method](null, "", url);
    } catch {
      // Safari limits how often history may change; the page still works from `url`.
    }
    render();
  }

  search.addEventListener("input", () => update("replaceState", { q: search.value }));
  for (const chip of chips) chip.addEventListener("click", () => update("pushState", { path: chip.dataset.filterPath }));
  empty.querySelector("button").addEventListener("click", () => {
    update("pushState", { q: "", path: "" });
    search.focus();
  });

  for (const input of goals)
    input.addEventListener("change", () => update("replaceState", { goal: input.value, focus: "" }));
  for (const group of focusGroups)
    group.addEventListener("change", (event) => update("replaceState", { focus: event.target.value }));
  reset.querySelector("button").addEventListener("click", () => {
    update("replaceState", { goal: "", focus: "" });
    goals[0].focus();
  });

  window.addEventListener("popstate", () => {
    url = new URL(location.href);
    render();
  });

  for (const el of $$("[data-no-js]")) el.hidden = true;
  $("[data-library-controls]").hidden = false;
  $("[data-finder-controls]").hidden = false;
  render();
})();
