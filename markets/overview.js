// Overview helpers: jump links to the visible sections, and the summary/full-detail toggle on card sections.
(function () {
  const main = document.getElementById("directoryMain");
  const index = document.getElementById("sectionIndex");
  if (!main || !index) return;

  function label(section) {
    return section.dataset.indexLabel || section.querySelector(".context-label")?.textContent.trim() || "";
  }

  function renderIndex() {
    const links = [...main.querySelectorAll(":scope > section[id]")]
      .filter((section) => !section.hidden && label(section))
      .map((section) => `<a href="#${section.id}">${label(section).replace(/[&<>"]/g, "")}</a>`);
    const html = links.length > 1 ? `<span>On this page</span>${links.join("")}` : "";
    if (index.innerHTML !== html) index.innerHTML = html;
  }

  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      renderIndex();
    });
  }).observe(main, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] });
  renderIndex();

  main.addEventListener("click", (event) => {
    const button = event.target.closest("[data-detail-toggle]");
    if (!button) return;
    const open = button.closest("[data-compact]").classList.toggle("is-detailed");
    button.setAttribute("aria-expanded", String(open));
    button.textContent = open ? "Show summaries" : "Show full detail";
  });
})();
