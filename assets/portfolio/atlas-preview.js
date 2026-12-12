const datasets = new Map();

function loadMap(map) {
  if (!datasets.has(map)) {
    const directory = new URL(`../../markets/data/${map}/`, import.meta.url);
    const load = async (name) => {
      const response = await fetch(new URL(`${name}.json`, directory));
      if (!response.ok) throw new Error(`Atlas data unavailable: ${name}`);
      return response.json();
    };
    datasets.set(map, Promise.all([load("entries"), load("taxonomy")]).catch((error) => {
      datasets.delete(map);
      throw error;
    }));
  }
  return datasets.get(map);
}

const trace = document.querySelector("[data-atlas-trace]");
if (trace) {
  const detail = trace.querySelector("[data-trace-detail]");
  let selection = 0;
  const describe = async (link) => {
    const version = ++selection;
    detail.textContent = link.querySelector("small").textContent;
    try {
      const [entries] = await loadMap(link.dataset.traceMap);
      const entry = entries.find(({ id }) => id === link.dataset.traceEntry);
      if (version === selection && entry) detail.textContent = entry.blurb;
    } catch {
      // The company link and its role remain available without the preview.
    }
  };
  for (const link of trace.querySelectorAll("[data-trace-entry]")) {
    link.addEventListener("pointerenter", () => describe(link));
    link.addEventListener("focus", () => describe(link));
  }
}

const preview = document.querySelector("[data-atlas-preview]");
if (preview) {
  const tabs = [...preview.querySelectorAll("[data-preview-map]")];
  const results = preview.querySelector("[data-preview-results]");
  const bars = preview.querySelector("[data-preview-bars]");
  const open = preview.querySelector("[data-preview-open]");
  let selection = 0;

  const select = async (link) => {
    const version = ++selection;
    for (const tab of tabs) {
      if (tab === link) tab.setAttribute("aria-current", "true");
      else tab.removeAttribute("aria-current");
    }
    open.href = link.href;
    open.textContent = `Open ${link.textContent} map →`;
    results.hidden = true;
    try {
      const [entries, taxonomy] = await loadMap(link.dataset.previewMap);
      if (version !== selection) return;
      const counts = new Map();
      for (const entry of entries) counts.set(entry.segment, (counts.get(entry.segment) || 0) + 1);
      const top = taxonomy.segments
        .map(({ key, label }) => ({ label, count: counts.get(key) || 0 }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
      const largest = top[0]?.count || 1;
      bars.replaceChildren(...top.map(({ label, count }) => {
        const row = document.createElement("li");
        const title = document.createElement("span");
        title.textContent = label;
        const total = document.createElement("strong");
        total.textContent = count;
        const bar = document.createElement("span");
        bar.setAttribute("aria-hidden", "true");
        bar.className = "atlas-bars__track";
        bar.style.setProperty("--share", `${count / largest * 100}%`);
        row.append(title, total, bar);
        return row;
      }));
      preview.querySelector("[data-preview-count]").textContent = entries.length;
      results.hidden = false;
    } catch {
      // Direct links still work if directory data cannot be loaded here.
    }
  };
  for (const tab of tabs) {
    tab.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(tab);
    });
  }
  select(tabs[0]);
}
