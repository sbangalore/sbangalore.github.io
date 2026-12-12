const MAPS = {
  ai: {
    key: "ai",
    label: "AI Infrastructure",
    kicker: "AI infrastructure stack",
    title: "AI infra map",
    lede: "A map of compute, models, data/context, agent runtimes, serving, evaluation, security, and application infrastructure.",
    assetLabel: "Workloads",
    assetSingular: "Workload",
    assetCopy: "Which AI application or deployment pattern the product touches.",
    coverageLabel: "Workload coverage",
    verticalLabel: "Verticals",
    verticalSingular: "Vertical",
    verticalCopy: "Which buyer market or industrial constraint this touches.",
    verticalCoverageLabel: "Vertical-facing slice",
    stackLabel: "Open source",
    stackFilterLabel: "Open source only",
    stackPredicate: (entry) => (entry.access || []).includes("open_source"),
    primaryFlow: ["Supply flow", "Hardware to apps"],
    secondaryFlow: ["Control flow", "Context to governance"],
    literatureTitle: "Research feed and paper-to-product lineage",
    unbuiltLabel: "Open opportunities",
    unbuiltTitle: "Infrastructure gaps that have not hardened into default products yet",
    unbuiltCountLabel: "gaps",
    paths: {
      taxonomy: "./data/ai/taxonomy.json",
      entries: "./data/ai/entries.json",
      unbuilt: "./data/ai/unbuilt.json",
      literature: "./data/ai/literature.json",
      marketStructure: "./data/ai/market_structure.json",
      researchLedger: "./data/ai/research_ledger.json",
      analysis: "./data/ai/analysis.json",
    },
  },
  finance: {
    key: "finance",
    label: "Financial Markets",
    kicker: "Market structure & formation",
    title: "Markets directory",
    lede: "A map of venues, brokers, data rails, analytics, asset managers, and post-trade plumbing across traditional, crypto, and event markets.",
    assetLabel: "Asset classes",
    assetSingular: "Asset class",
    assetCopy: "Which instruments or markets the product touches.",
    coverageLabel: "Asset-class coverage",
    verticalLabel: "",
    verticalSingular: "",
    verticalCopy: "",
    verticalCoverageLabel: "",
    stackLabel: "In our stack",
    stackFilterLabel: "Only in our stack",
    stackPredicate: (entry) => Boolean(entry.in_our_stack),
    primaryFlow: ["Capital flow", "Down the stack"],
    secondaryFlow: ["Data flow", "Up the stack"],
    literatureTitle: "New ideas and paper-to-product lineage",
    unbuiltLabel: "Market openings & attempts",
    unbuiltTitle: "New market structures and the barriers to building them",
    unbuiltCountLabel: "ideas",
    paths: {
      taxonomy: "./data/finance/taxonomy.json",
      entries: "./data/finance/entries.json",
      unbuilt: "./data/finance/unbuilt.json",
      literature: "./data/finance/literature.json",
      marketStructure: "./data/finance/market_structure.json",
      researchLedger: "./data/finance/research_ledger.json",
      analysis: "./data/finance/analysis.json",
    },
  },
  compute: {
    key: "compute",
    label: "Compute Markets",
    kicker: "Compute as a financializable resource",
    title: "Compute markets infrastructure",
    lede: "How GPU capacity is produced, procured, contracted, financed, transferred, priced, verified, reconciled and settled, compared function by function with equities, commodities, electricity, FX, fixed income and crypto.",
    assetLabel: "Resources",
    assetSingular: "Compute resource",
    assetCopy: "Which hardware generation, capacity form or physical input the product touches.",
    coverageLabel: "Resource coverage",
    verticalLabel: "",
    verticalSingular: "",
    verticalCopy: "",
    verticalCoverageLabel: "",
    stackLabel: "Financial functions",
    stackFilterLabel: "Only financial or intermediary functions",
    stackPredicate: (entry) => (entry.pb_functions || []).length > 0,
    primaryFlow: ["Capacity flow", "Power to workload"],
    secondaryFlow: ["Money and risk flow", "Workload back to capital"],
    literatureTitle: "Compute pricing research and paper-to-product lineage",
    unbuiltLabel: "Openings and no-go record",
    unbuiltTitle: "Compute market structures and what blocks them",
    unbuiltCountLabel: "ideas",
    paths: {
      taxonomy: "./data/compute/taxonomy.json",
      entries: "./data/compute/entries.json",
      unbuilt: "./data/compute/unbuilt.json",
      literature: "./data/compute/literature.json",
      marketStructure: "./data/compute/market_structure.json",
      researchLedger: "./data/compute/research_ledger.json",
      analysis: "./data/compute/analysis.json",
    },
  },
};

const OPTIONAL_FACETS = [
  { key: "vertical", taxonomyKey: "verticals" },
  { key: "mechanism", taxonomyKey: "market_mechanisms" },
  { key: "adapter", taxonomyKey: "adapter_shapes" },
  { key: "lifecycle", taxonomyKey: "lifecycle_functions" },
  { key: "pb", taxonomyKey: "pb_functions" },
];

function facetEnabled(key) {
  const facet = OPTIONAL_FACETS.find((item) => item.key === key);
  return !facet || Boolean(taxonomy[facet.taxonomyKey]?.length);
}

const state = {
  map: "ai",
  view: "overview",
  dealKind: "all",
  query: "",
  stackOnly: false,
  sort: "segment",
  filters: {
    segment: new Set(),
    layer: new Set(),
    asset: new Set(),
    vertical: new Set(),
    region: new Set(),
    cost: new Set(),
    status: new Set(),
    mechanism: new Set(),
    adapter: new Set(),
    lifecycle: new Set(),
    pb: new Set(),
  },
};

let taxonomy = {};
let entries = [];
let unbuilt = { items: [] };
let literature = { sources: [], recent_signals: [] };
let marketStructure = { markets: [] };
let researchLedger = { items: [] };
let analysis = {};
let lookup = {};

const VIEW_GUIDES = {
  overview: "See where directory entries cluster before exploring flows and research.",
  matrix: "Compare infrastructure layers and segments. Select a cell to see the matching entries.",
  directory: "Find companies and products by name or filter by the functions they perform.",
  research: "Read the evidence, market assessments, and open commercial questions.",
};

const $ = (id) => document.getElementById(id);
const activeMap = () => MAPS[state.map] || MAPS.ai;

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}: ${response.status}`);
  return response.json();
}

function buildLookup() {
  const listLookup = (name) => new Map((taxonomy[name] || []).map((item) => [item.key, item]));
  lookup = {
    segment: listLookup("segments"),
    layer: listLookup("layers"),
    asset: listLookup("asset_classes"),
    region: listLookup("regions"),
    cost: listLookup("cost_tiers"),
    status: listLookup("statuses"),
    access: listLookup("access"),
    depth: listLookup("data_depth"),
    vertical: listLookup("verticals"),
    mechanism: listLookup("market_mechanisms"),
    adapter: listLookup("adapter_shapes"),
    lifecycle: listLookup("lifecycle_functions"),
    pb: listLookup("pb_functions"),
  };
}

function itemLabel(kind, key) {
  return lookup[kind]?.get(key)?.label || key;
}

function segmentColor(key) {
  return lookup.segment.get(key)?.color || "#7dd3fc";
}

const countryNames =
  typeof Intl !== "undefined" && Intl.DisplayNames
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

function countryLabel(code) {
  if (!code) return "";
  const upper = String(code).toUpperCase();
  try {
    return countryNames?.of(upper) || upper;
  } catch {
    return upper;
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function readUrlState() {
  const params = new URLSearchParams(window.location.search);
  state.map = MAPS[params.get("map")] ? params.get("map") : "ai";
  state.view = ["overview", "matrix", "directory", "research"].includes(params.get("view")) ? params.get("view") : "overview";
  state.query = params.get("q") || "";
  state.stackOnly = params.get("stack") === "1";
  state.sort = params.get("sort") || "segment";
  for (const facet of Object.keys(state.filters)) {
    state.filters[facet] = new Set((params.get(facet) || "").split(",").filter(Boolean));
  }
}

function writeUrlState() {
  const params = new URLSearchParams();
  if (state.map !== "ai") params.set("map", state.map);
  if (state.view !== "overview") params.set("view", state.view);
  if (state.query) params.set("q", state.query);
  if (state.stackOnly) params.set("stack", "1");
  if (state.sort !== "segment") params.set("sort", state.sort);
  for (const [facet, values] of Object.entries(state.filters)) {
    if (!facetEnabled(facet)) continue;
    if (values.size) params.set(facet, [...values].join(","));
  }
  const query = params.toString();
  window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
}

function setView(view) {
  state.view = ["overview", "matrix", "directory", "research"].includes(view) ? view : "overview";
}

function textBlob(entry) {
  return [
    entry.name,
    entry.blurb,
    entry.country,
    countryLabel(entry.country),
    entry.origin,
    entry.notes,
    ...(entry.market_mechanisms || []).map((key) => itemLabel("mechanism", key)),
    ...(entry.adapter_shapes || []).map((key) => itemLabel("adapter", key)),
    ...(entry.lifecycle || []).map((key) => itemLabel("lifecycle", key)),
    ...(entry.pb_functions || []).map((key) => itemLabel("pb", key)),
    entry.pb_note,
    ...(entry.tags || []),
    ...(entry.notable || []),
    ...entryVerticals(entry).map((key) => itemLabel("vertical", key)),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

const aiVerticalFallback = {
  chat: ["consumer", "enterprise_ops"],
  coding: ["software_engineering"],
  rag_search: ["enterprise_ops"],
  agents: ["enterprise_ops"],
  voice: ["customer_ops"],
  audio: ["creative_media"],
  vision: ["robotics_manufacturing", "healthcare_bio", "simulation_autonomy"],
  video: ["creative_media"],
  robotics: ["robotics_embodied", "robotics_manufacturing"],
  science_bio: ["healthcare_bio"],
  creative: ["creative_media"],
  on_device: ["consumer", "edge_device"],
  enterprise_automation: ["enterprise_ops"],
  multi_modal: ["enterprise_ops", "consumer"],
  multi_workload: ["multi_vertical"],
};

function entryVerticals(entry) {
  if (!taxonomy.verticals?.length) return [];
  if (entry.verticals?.length) return entry.verticals;
  const derived = new Set();
  for (const asset of entry.asset_classes || []) {
    for (const vertical of aiVerticalFallback[asset] || []) derived.add(vertical);
  }
  return [...derived];
}

function intersects(values = [], selected) {
  return selected.size === 0 || values.some((value) => selected.has(value));
}

function entryMatches(entry) {
  if (state.query && !textBlob(entry).includes(state.query.toLowerCase())) return false;
  if (state.stackOnly && !activeMap().stackPredicate(entry)) return false;
  if (state.filters.segment.size && !state.filters.segment.has(entry.segment)) return false;
  if (!intersects(entry.layers, state.filters.layer)) return false;
  if (!intersects(entry.asset_classes, state.filters.asset)) return false;
  if (taxonomy.verticals?.length && !intersects(entryVerticals(entry), state.filters.vertical)) return false;
  if (state.filters.region.size && !state.filters.region.has(entry.region)) return false;
  if (state.filters.cost.size && !state.filters.cost.has(entry.cost_tier)) return false;
  if (state.filters.status.size && !state.filters.status.has(entry.status || "active")) return false;
  if (taxonomy.market_mechanisms?.length && !intersects(entry.market_mechanisms, state.filters.mechanism)) return false;
  if (taxonomy.adapter_shapes?.length && !intersects(entry.adapter_shapes, state.filters.adapter)) return false;
  if (taxonomy.lifecycle_functions?.length && !intersects(entry.lifecycle, state.filters.lifecycle)) return false;
  if (taxonomy.pb_functions?.length && !intersects(entry.pb_functions, state.filters.pb)) return false;
  return true;
}

function filteredEntries() {
  return entries.filter(entryMatches);
}

function matrixEntries() {
  return entries.filter((entry) => {
    if (state.query && !textBlob(entry).includes(state.query.toLowerCase())) return false;
    if (state.stackOnly && !activeMap().stackPredicate(entry)) return false;
    if (!intersects(entry.asset_classes, state.filters.asset)) return false;
    if (taxonomy.verticals?.length && !intersects(entryVerticals(entry), state.filters.vertical)) return false;
    if (state.filters.region.size && !state.filters.region.has(entry.region)) return false;
    if (state.filters.cost.size && !state.filters.cost.has(entry.cost_tier)) return false;
    if (state.filters.status.size && !state.filters.status.has(entry.status || "active")) return false;
    if (taxonomy.market_mechanisms?.length && !intersects(entry.market_mechanisms, state.filters.mechanism)) return false;
    if (taxonomy.adapter_shapes?.length && !intersects(entry.adapter_shapes, state.filters.adapter)) return false;
    if (taxonomy.lifecycle_functions?.length && !intersects(entry.lifecycle, state.filters.lifecycle)) return false;
    if (taxonomy.pb_functions?.length && !intersects(entry.pb_functions, state.filters.pb)) return false;
    return true;
  });
}

function renderStats() {
  const config = activeMap();
  $("statEntries").textContent = entries.length;
  $("statSegments").textContent = taxonomy.segments.length;
  $("statAssets").textContent = taxonomy.asset_classes.length;
  $("statStack").textContent = entries.filter(config.stackPredicate).length;
  $("statAssetsLabel").textContent = config.assetLabel;
  $("statStackLabel").textContent = config.stackLabel;
}

function renderDirectorySummary() {
  const counts = new Map();
  for (const entry of entries) counts.set(entry.segment, (counts.get(entry.segment) || 0) + 1);
  const top = taxonomy.segments
    .map((segment) => ({ ...segment, count: counts.get(segment.key) || 0 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);
  const topThree = top.slice(0, 3).reduce((total, segment) => total + segment.count, 0);
  const share = entries.length ? Math.round(topThree / entries.length * 100) : 0;
  $("directoryConcentration").textContent =
    `${share}% of the ${entries.length} listed entries are in the three largest categories. Select a category to browse it.`;
  const largest = top[0]?.count || 1;
  $("directoryCategoryBars").innerHTML = top.map(({ key, label, count }) => `
    <li>
      <button type="button" data-summary-segment="${escapeHtml(key)}">
        <span>${escapeHtml(label)}</span>
        <strong>${count}</strong>
        <i aria-hidden="true" style="--share:${count / largest * 100}%"></i>
      </button>
    </li>
  `).join("");
}

function renderMapChrome() {
  const config = activeMap();
  document.title = `${config.label} - Infrastructure Atlas`;
  document.body.dataset.view = state.view;
  document.body.dataset.map = state.map;
  $("mapKicker").textContent = config.kicker;
  $("mapTitle").textContent = config.title;
  $("mapLede").textContent = config.lede;
  $("assetLegendLabel").textContent = config.assetSingular;
  $("assetLegendCopy").textContent = config.assetCopy;
  $("verticalLegend").hidden = !taxonomy.verticals?.length;
  $("verticalLegendLabel").textContent = config.verticalSingular || "Vertical";
  $("verticalLegendCopy").textContent = config.verticalCopy || "";
  $("primaryFlowLabel").textContent = config.primaryFlow[0];
  $("primaryFlowSub").textContent = config.primaryFlow[1];
  $("secondaryFlowLabel").textContent = config.secondaryFlow[0];
  $("secondaryFlowSub").textContent = config.secondaryFlow[1];
  $("coverageHeading").textContent = config.coverageLabel;
  $("stackOnlyText").textContent = config.stackFilterLabel;
  $("literatureTitle").textContent = config.literatureTitle;
  $("unbuiltLabel").textContent = config.unbuiltLabel;
  $("unbuiltTitle").textContent = config.unbuiltTitle;
  $("mapSwitcher").innerHTML = Object.values(MAPS)
    .map(
      (item) => `
        <button class="${item.key === state.map ? "is-active" : ""}" type="button" data-map-key="${item.key}">
          ${escapeHtml(item.label)}
        </button>
      `,
    )
    .join("");
  $("viewSwitcher").querySelectorAll("[data-view-key]").forEach((button) => {
    const active = button.dataset.viewKey === state.view;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", active);
  });
  $("viewGuide").textContent = VIEW_GUIDES[state.view];
  updateViewVisibility();
}

function updateViewVisibility() {
  document.querySelectorAll("[data-view-section]").forEach((section) => {
    const views = (section.dataset.viewSection || "").split(" ");
    const analysisKey = section.dataset.analysis;
    const analysisData = analysisKey ? analysis[analysisKey] : null;
    const available =
      (section.id !== "verticalMaturityShell" || Boolean(taxonomy.verticals?.length)) &&
      (section.id !== "marketStructureShell" || Boolean((marketStructure.markets || []).length)) &&
      (!analysisKey || Boolean(analysisData?.rows?.length || analysisData?.functions?.length || analysisData?.items?.length || analysisData?.audiences?.length || analysisData?.events?.length));
    section.hidden = !available || !views.includes(state.view);
  });
}

function renderFlowLegend() {
  const flows = taxonomy.legend_flows || {};
  const chip = (key) => {
    const segment = lookup.segment.get(key);
    if (!segment) return "";
    return `<span class="flow-chip" style="--chip:${segment.color}">${escapeHtml(segment.label)}</span>`;
  };
  $("capitalFlowRoot").innerHTML = (flows.capital_chain || []).map(chip).join('<span class="flow-arrow">-></span>');
  $("dataFlowRoot").innerHTML = (flows.data_chain || []).map(chip).join('<span class="flow-arrow">-></span>');
  $("flowScopeNote").textContent = flows.scope_note || flows.description || "";
}

function facetConfigs() {
  const config = activeMap();
  return [
    { key: "segment", title: "Segment", items: taxonomy.segments, entryKey: "segment" },
    { key: "layer", title: "Layer", items: taxonomy.layers, entryKey: "layers" },
    { key: "asset", title: config.assetSingular, items: taxonomy.asset_classes, entryKey: "asset_classes" },
    ...(taxonomy.verticals?.length ? [{ key: "vertical", title: config.verticalSingular, items: taxonomy.verticals, entryKey: "verticals" }] : []),
    ...(taxonomy.market_mechanisms?.length ? [{ key: "mechanism", title: "Mechanism", items: taxonomy.market_mechanisms, entryKey: "market_mechanisms" }] : []),
    ...(taxonomy.adapter_shapes?.length ? [{ key: "adapter", title: "Adapter shape", items: taxonomy.adapter_shapes, entryKey: "adapter_shapes" }] : []),
    ...(taxonomy.lifecycle_functions?.length ? [{ key: "lifecycle", title: "Lifecycle function", items: taxonomy.lifecycle_functions, entryKey: "lifecycle" }] : []),
    ...(taxonomy.pb_functions?.length ? [{ key: "pb", title: "Prime-brokerage function", items: taxonomy.pb_functions, entryKey: "pb_functions" }] : []),
    { key: "region", title: "Region", items: taxonomy.regions, entryKey: "region" },
    { key: "cost", title: "Cost", items: taxonomy.cost_tiers, entryKey: "cost_tier" },
    { key: "status", title: "Status", items: taxonomy.statuses, entryKey: "status" },
  ];
}

function countForFacet(config, itemKey) {
  if (config.key === "vertical") return entries.filter((entry) => entryVerticals(entry).includes(itemKey)).length;
  return entries.filter((entry) => {
    const value = entry[config.entryKey] || (config.key === "status" ? "active" : undefined);
    return Array.isArray(value) ? value.includes(itemKey) : value === itemKey;
  }).length;
}

function renderFacets() {
  $("facetRoot").innerHTML = facetConfigs()
    .map((config) => {
      const options = config.items
        .map((item) => {
          const active = state.filters[config.key].has(item.key);
          const color = config.key === "segment" ? ` style="--facet:${item.color}"` : "";
          return `
            <button class="facet-option ${active ? "is-active" : ""}" data-facet="${config.key}" data-key="${item.key}" type="button"${color}>
              <span>${escapeHtml(item.label)}</span>
              <small>${countForFacet(config, item.key)}</small>
            </button>
          `;
        })
        .join("");
      return `
        <section class="facet" data-facet="${config.key}">
          <h3>${escapeHtml(config.title)}</h3>
          <div class="facet__options">${options}</div>
        </section>
      `;
    })
    .join("");
}

function matrixCellInfo(layerKey, segmentKey, count) {
  const cells = taxonomy.matrix_cells || {};
  const key = `${layerKey}|${segmentKey}`;
  const structural = new Map((cells.structural || []).map((cell) => [`${cell.layer}|${cell.segment}`, cell]));
  const opportunity = new Map((cells.opportunity || []).map((cell) => [`${cell.layer}|${cell.segment}`, cell]));
  const commodity = new Map((cells.commodity || []).map((cell) => [`${cell.layer}|${cell.segment}`, cell]));
  const structCell = structural.get(key);
  const oppCell = opportunity.get(key);
  const comCell = commodity.get(key);
  if (count > 0) {
    const heat = count >= 7 ? "heat-3" : count >= 3 ? "heat-2" : "heat-1";
    return {
      className: `cell lit ${heat}${comCell ? " commodity" : ""}${oppCell ? " flagged" : ""}`,
      text: count,
      note: comCell?.note || oppCell?.note,
    };
  }
  if (structCell) return { className: "cell structural", text: "x", note: structCell.reason };
  if (oppCell) return { className: "cell open flagged", text: "0", note: oppCell.note };
  return { className: "cell open", text: "0", note: "No curated entry in this cell yet." };
}

function renderMatrix() {
  const cols = taxonomy.segments.length;
  const counts = new Map();
  const list = matrixEntries();
  $("matrixActiveFilters").innerHTML = activeFilterHtml() || `<span>${list.length} entries in matrix</span>`;
  for (const entry of list) {
    for (const layer of entry.layers || []) {
      const key = `${layer}|${entry.segment}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  const header = `
    <div class="matrix-corner"></div>
    ${taxonomy.segments
      .map((segment) => `<div class="matrix-seg" title="${escapeHtml(segment.description || "")}" style="--seg:${segment.color}">${escapeHtml(segment.label)}</div>`)
      .join("")}
  `;
  const rows = taxonomy.layers
    .map((layer) => {
      const cells = taxonomy.segments
        .map((segment) => {
          const count = counts.get(`${layer.key}|${segment.key}`) || 0;
          const info = matrixCellInfo(layer.key, segment.key, count);
          const title = `${layer.label} / ${segment.label}: ${info.note || count}`;
          if (info.className.includes("structural")) {
            return `<div class="${info.className}" title="${escapeHtml(title)}">${escapeHtml(info.text)}</div>`;
          }
          return `<button class="${info.className}" title="${escapeHtml(title)}" data-matrix-segment="${segment.key}" data-matrix-layer="${layer.key}" type="button" style="--seg:${segment.color}">${escapeHtml(info.text)}</button>`;
        })
        .join("");
      return `<div class="matrix-layer" title="${escapeHtml(layer.description || "")}">${escapeHtml(layer.label)}</div>${cells}`;
    })
    .join("");
  $("matrixRoot").style.setProperty("--matrix-columns", cols);
  $("matrixRoot").innerHTML = header + rows;
  renderGapRadar(counts);
}

function renderGapRadar(counts) {
  const root = $("gapRadar");
  if (!root) return;
  const cells = taxonomy.matrix_cells || {};
  const structural = new Set((cells.structural || []).map((c) => `${c.layer}|${c.segment}`));
  const opportunity = new Map((cells.opportunity || []).map((c) => [`${c.layer}|${c.segment}`, c]));
  const rowTotals = new Map();
  const colTotals = new Map();
  for (const layer of taxonomy.layers) {
    for (const segment of taxonomy.segments) {
      const n = counts.get(`${layer.key}|${segment.key}`) || 0;
      rowTotals.set(layer.key, (rowTotals.get(layer.key) || 0) + n);
      colTotals.set(segment.key, (colTotals.get(segment.key) || 0) + n);
    }
  }
  const gaps = [];
  for (const layer of taxonomy.layers) {
    for (const segment of taxonomy.segments) {
      const key = `${layer.key}|${segment.key}`;
      if ((counts.get(key) || 0) > 0 || structural.has(key)) continue;
      const heat = (rowTotals.get(layer.key) || 0) + (colTotals.get(segment.key) || 0);
      if (heat === 0) continue;
      gaps.push({ layer, segment, heat, flagged: opportunity.has(key), note: opportunity.get(key)?.note });
    }
  }
  gaps.sort((a, b) => b.heat - a.heat || Number(b.flagged) - Number(a.flagged));
  const top = gaps.slice(0, 8);
  root.innerHTML = top.length
    ? top
        .map(
          (gap) => `
        <button class="gap-item ${gap.flagged ? "is-flagged" : ""}" type="button" data-matrix-segment="${gap.segment.key}" data-matrix-layer="${gap.layer.key}" title="${escapeHtml(gap.note || "Empty cell in a busy neighborhood — no curated entry yet.")}">
          <span class="gap-item__cell">${escapeHtml(gap.layer.label)} × ${escapeHtml(gap.segment.label)}</span>
          <span class="gap-item__heat">${gap.heat} nearby${gap.flagged ? " · flagged" : ""}</span>
        </button>`
        )
        .join("")
    : `<span class="gap-empty">No empty cells in busy neighborhoods under the current filters.</span>`;
}

function renderAssetRail() {
  const counts = new Map();
  for (const entry of entries) {
    for (const asset of entry.asset_classes || []) counts.set(asset, (counts.get(asset) || 0) + 1);
  }
  $("matrixAssetRoot").innerHTML = taxonomy.asset_classes
    .map((asset) => {
      const count = counts.get(asset.key) || 0;
      const active = state.filters.asset.has(asset.key);
      return `
        <button class="asset-pill ${active ? "is-active" : ""}" type="button" data-asset="${asset.key}">
          <span>${escapeHtml(asset.label)}</span>
          <strong>${count}</strong>
        </button>
      `;
    })
    .join("");
}

function renderVerticalRail() {
  const root = $("matrixVerticalRoot");
  const rail = $("verticalRail");
  if (!taxonomy.verticals?.length) {
    rail.hidden = true;
    root.innerHTML = "";
    return;
  }
  rail.hidden = false;
  $("verticalHeading").textContent = activeMap().verticalCoverageLabel || "Vertical-facing slice";
  const counts = new Map();
  for (const entry of entries) {
    for (const vertical of entryVerticals(entry)) counts.set(vertical, (counts.get(vertical) || 0) + 1);
  }
  root.innerHTML = taxonomy.verticals
    .map((vertical) => {
      const count = counts.get(vertical.key) || 0;
      const active = state.filters.vertical.has(vertical.key);
      return `
        <button class="asset-pill vertical-pill ${active ? "is-active" : ""}" type="button" data-vertical="${vertical.key}" title="${escapeHtml(vertical.description || "")}">
          <span>${escapeHtml(vertical.label)}</span>
          <strong>${count}</strong>
        </button>
      `;
    })
    .join("");
}

function verticalRows(verticalKey) {
  return entries.filter((entry) => entryVerticals(entry).includes(verticalKey));
}

function verticalComponents(rows) {
  const hasLayer = (key) => rows.some((entry) => (entry.layers || []).includes(key));
  const hasSegment = (...keys) => rows.some((entry) => keys.includes(entry.segment));
  return {
    infra: hasLayer("industrial_inputs") || hasLayer("physical_compute") || hasSegment("compute_hardware", "cloud_platforms", "datacenter_power", "semiconductor_supply", "industrial_materials"),
    models: hasLayer("model_supply") || hasSegment("model_labs", "open_model_ops"),
    data: hasLayer("data_context") || hasSegment("data_context", "retrieval_memory"),
    runtime: hasLayer("orchestration_runtime") || hasLayer("serving_inference") || hasSegment("orchestration_agents", "serving_inference"),
    apps: hasLayer("application_layer") || hasSegment("app_infra"),
    control: hasLayer("eval_observability") || hasLayer("ops_governance") || hasSegment("eval_observability", "security_governance"),
  };
}

function maturityStage(rows, components, layerCount, segmentCount) {
  const componentCount = Object.values(components).filter(Boolean).length;
  if (!rows.length) return { key: "unmapped", label: "Unmapped", rank: 0 };
  if (!components.apps && components.infra) return { key: "supply", label: "Supply-side", rank: 1 };
  if (rows.length >= 18 && layerCount >= 7 && segmentCount >= 6 && componentCount >= 5) return { key: "mature", label: "Mature", rank: 4 };
  if (rows.length >= 8 && layerCount >= 5 && componentCount >= 4) return { key: "forming", label: "Stack-forming", rank: 3 };
  if (rows.length >= 3 && components.apps) return { key: "app", label: "App-led", rank: 2 };
  return { key: "nascent", label: "Nascent", rank: 1 };
}

function renderVerticalMaturity() {
  const shell = $("verticalMaturityShell");
  const grid = $("verticalMaturityGrid");
  if (!taxonomy.verticals?.length) {
    shell.hidden = true;
    grid.innerHTML = "";
    return;
  }
  shell.hidden = false;
  $("verticalMaturityLegend").innerHTML = ["Mature", "Stack-forming", "App-led", "Nascent", "Supply-side"]
    .map((label) => `<span>${escapeHtml(label)}</span>`)
    .join("");
  const componentLabels = {
    infra: "Infra",
    models: "Models",
    data: "Data",
    runtime: "Runtime",
    apps: "Apps",
    control: "Control",
  };
  let rows = taxonomy.verticals
    .map((vertical) => {
      const verticalEntries = verticalRows(vertical.key);
      const layers = new Set(verticalEntries.flatMap((entry) => entry.layers || []));
      const segments = new Set(verticalEntries.map((entry) => entry.segment));
      const components = verticalComponents(verticalEntries);
      const componentCount = Object.values(components).filter(Boolean).length;
      const stage = maturityStage(verticalEntries, components, layers.size, segments.size);
      return { vertical, verticalEntries, layers, segments, components, componentCount, stage };
    })
    .sort((a, b) => b.stage.rank - a.stage.rank || b.verticalEntries.length - a.verticalEntries.length || a.vertical.label.localeCompare(b.vertical.label));
  grid.innerHTML = rows
    .map(
      (item) => `
        <button class="maturity-card maturity-card--${item.stage.key} ${state.filters.vertical.has(item.vertical.key) ? "is-active" : ""}" type="button" data-vertical="${item.vertical.key}">
          <span class="maturity-card__stage">${escapeHtml(item.stage.label)}</span>
          <strong>${escapeHtml(item.vertical.label)}</strong>
          <span class="maturity-card__metrics">${item.verticalEntries.length} entries · ${item.layers.size} layers · ${item.segments.size} segments</span>
          <span class="maturity-card__components" aria-label="${item.componentCount} of 6 stack components covered">
            ${Object.entries(componentLabels)
              .map(([key, label]) => `<i class="${item.components[key] ? "is-covered" : ""}" title="${escapeHtml(label)}">${escapeHtml(label)}</i>`)
              .join("")}
          </span>
        </button>
      `,
    )
    .join("");
}

function marketMatchesState(market) {
  const mapsTo = market.maps_to || {};
  if (state.filters.segment.size && !state.filters.segment.has(mapsTo.segment)) return false;
  if (state.filters.layer.size && !intersects(mapsTo.layers || [], state.filters.layer)) return false;
  if (state.filters.asset.size && !intersects(mapsTo.asset_classes || mapsTo.assets || [], state.filters.asset)) return false;
  if (taxonomy.verticals?.length && state.filters.vertical.size && !intersects(mapsTo.verticals || [], state.filters.vertical)) return false;
  if (state.query) {
    const blob = [
      market.name,
      market.stage,
      market.summary,
      market.read,
      market.profit_wedge,
      ...(market.examples || []),
      ...(mapsTo.verticals || []).map((key) => itemLabel("vertical", key)),
      mapsTo.segment ? itemLabel("segment", mapsTo.segment) : "",
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!blob.includes(state.query.toLowerCase())) return false;
  }
  return true;
}

function scoreClass(score, invert = false) {
  const value = Number(score || 0);
  const high = invert ? value <= 2 : value >= 4;
  const mid = invert ? value === 3 : value === 3;
  if (high) return "is-good";
  if (mid) return "is-mid";
  return "is-hard";
}

function renderScore(label, value, invert = false) {
  return `
    <div class="structure-score ${scoreClass(value, invert)}">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
    </div>
  `;
}

function renderMarketStructure() {
  const shell = $("marketStructureShell");
  const grid = $("marketStructureGrid");
  const markets = marketStructure.markets || [];
  if (!markets.length) {
    shell.hidden = true;
    grid.innerHTML = "";
    return;
  }
  shell.hidden = false;
  $("marketStructureDescription").textContent = marketStructure.description || "";
  const filtered = markets.filter(marketMatchesState);
  const visible = filtered
    .sort((a, b) => (b.attractiveness || 0) - (a.attractiveness || 0) || a.name.localeCompare(b.name))
    .slice(0, state.view === "overview" ? 6 : filtered.length);
  $("marketStructureCount").textContent = state.view === "overview" && filtered.length > visible.length ? `${visible.length} of ${filtered.length} markets` : `${filtered.length} markets`;
  grid.innerHTML = visible
    .map((market) => {
      const mapsTo = market.maps_to || {};
      const examples = (market.examples || []).slice(0, 5).map((item) => badge(item, "badge--muted")).join("");
      const tags = [
        mapsTo.segment ? badge(itemLabel("segment", mapsTo.segment)) : "",
        ...(mapsTo.layers || []).slice(0, 2).map((key) => badge(itemLabel("layer", key))),
        ...(mapsTo.verticals || []).slice(0, 2).map((key) => badge(itemLabel("vertical", key), "badge--vertical")),
        ...(mapsTo.asset_classes || mapsTo.assets || []).slice(0, 2).map((key) => badge(itemLabel("asset", key))),
      ].join("");
      return `
        <article class="market-card">
          <div class="market-card__head">
            <span>${escapeHtml(market.stage || "stage unknown")}</span>
            <strong>${escapeHtml(market.name)}</strong>
          </div>
          <p>${escapeHtml(market.summary || "")}</p>
          <div class="structure-score-grid">
            ${renderScore("Attract", market.attractiveness)}
            ${renderScore("Growth", market.growth)}
            ${renderScore("Crowding", market.competition, true)}
            ${renderScore("Resources", market.resource_intensity, true)}
            ${renderScore("Distribution", market.distribution_difficulty, true)}
            ${renderScore("TAM/winner", market.tam_per_winner)}
          </div>
          ${market.profit_wedge ? `<p class="market-card__wedge">${escapeHtml(market.profit_wedge)}</p>` : ""}
          ${market.who_pays || market.moat ? `<p class="market-card__meta">${market.who_pays ? `<strong>Who pays:</strong> ${escapeHtml(market.who_pays)}` : ""}${market.who_pays && market.moat ? " · " : ""}${market.moat ? `<strong>Moat:</strong> ${escapeHtml(market.moat)}` : ""}</p>` : ""}
          ${market.registry_id || market.registry_note ? `<p class="market-card__registry">${market.registry_id ? `registry: ${escapeHtml(market.registry_id)}` : ""}${market.registry_id && market.registry_note ? " — " : ""}${escapeHtml(market.registry_note || "")}${market.registry?.verdict ? ` · ${escapeHtml(market.registry.verdict)} / rank ${escapeHtml(String(market.registry.rank_score ?? ""))}` : ""}</p>` : ""}
          ${tags ? `<div class="badge-row">${tags}</div>` : ""}
          ${examples ? `<div class="badge-row market-card__examples">${examples}</div>` : ""}
          ${market.against ? `<p class="market-card__meta"><strong>Against:</strong> ${escapeHtml(market.against)}</p>` : ""}
          ${renderInlineSources(market.sources)}
        </article>
      `;
    })
    .join("");
}

function badge(text, className = "") {
  return `<span class="badge ${className}">${escapeHtml(text)}</span>`;
}

const NEW_ENTRY_DAYS = 60;

function formatDay(iso) {
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function isNewEntry(entry) {
  if (!entry.is_new) return false;
  const added = Date.parse(`${entry.added_at || entry.verified_at || ""}T00:00:00Z`);
  return Number.isNaN(added) || Date.now() - added < NEW_ENTRY_DAYS * 86400000;
}

function renderEntryCard(entry) {
  const segment = lookup.segment.get(entry.segment);
  const layers = (entry.layers || []).slice(0, 2).map((key) => badge(itemLabel("layer", key))).join("");
  const assets = (entry.asset_classes || []).slice(0, 3).map((key) => badge(itemLabel("asset", key))).join("");
  const mechanisms = (entry.market_mechanisms || []).slice(0, 2).map((key) => badge(itemLabel("mechanism", key))).join("");
  const verticals = entryVerticals(entry).slice(0, 2).map((key) => badge(itemLabel("vertical", key), "badge--vertical")).join("");
  const country = entry.country ? `<span title="${escapeHtml(countryLabel(entry.country))}">HQ ${escapeHtml(entry.country)}</span>` : "";
  const checked = entry.verified_at ? formatDay(entry.verified_at) : "";
  return `
    <article class="entry-card" style="--seg:${segment?.color || "#7dd3fc"}">
      <button class="entry-card__button" type="button" data-entry-id="${entry.id}">
        <span class="entry-card__segment">${escapeHtml(segment?.label || entry.segment)}</span>
        <strong>${escapeHtml(entry.name)}${isNewEntry(entry) ? ` <span class="entry-card__new">New</span>` : ""}</strong>
        <p>${escapeHtml(entry.blurb)}</p>
        <div class="badge-row">${layers}${assets}${mechanisms}${verticals}</div>
        <div class="entry-card__meta">
          <span>${escapeHtml(itemLabel("region", entry.region))}</span>
          ${country}
          <span>${escapeHtml(itemLabel("cost", entry.cost_tier || "enterprise"))}</span>
          ${activeMap().stackPredicate(entry) ? `<span>${escapeHtml(activeMap().stackLabel)}</span>` : ""}
          ${checked ? `<span class="entry-card__checked" title="Last checked against a primary source">Checked ${escapeHtml(checked)}</span>` : ""}
        </div>
      </button>
    </article>
  `;
}

function sortEntries(list) {
  const copy = [...list];
  if (state.sort === "name") return copy.sort((a, b) => a.name.localeCompare(b.name));
  if (state.sort === "founded") return copy.sort((a, b) => (a.founded || 9999) - (b.founded || 9999));
  if (state.sort === "checked") return copy.sort((a, b) => (b.verified_at || "").localeCompare(a.verified_at || "") || a.name.localeCompare(b.name));
  if (state.sort === "cost") {
    const order = { free: 0, freemium: 1, paid: 2, enterprise: 3 };
    return copy.sort((a, b) => (order[a.cost_tier] ?? 9) - (order[b.cost_tier] ?? 9) || a.name.localeCompare(b.name));
  }
  return copy.sort((a, b) => {
    const s = itemLabel("segment", a.segment).localeCompare(itemLabel("segment", b.segment));
    return s || a.name.localeCompare(b.name);
  });
}

function activeFilterHtml() {
  const chips = [];
  if (state.query) chips.push({ label: `Search: ${state.query}`, facet: "query" });
  if (state.stackOnly) chips.push({ label: activeMap().stackLabel, facet: "stack" });
  for (const [facet, values] of Object.entries(state.filters)) {
    if (!facetEnabled(facet)) continue;
    for (const value of values) {
      const kind = facet === "cost" ? "cost" : facet;
      chips.push({ label: itemLabel(kind, value), facet, value });
    }
  }
  return chips
    .map((chip) => `<button type="button" data-clear-facet="${chip.facet}" data-clear-value="${chip.value || ""}">${escapeHtml(chip.label)} <span>×</span></button>`)
    .join("");
}

function renderDirectory() {
  const list = sortEntries(filteredEntries());
  $("resultTitle").textContent = `${list.length} ${list.length === 1 ? "entry" : "entries"}`;
  $("activeFilters").innerHTML = activeFilterHtml();
  if (!list.length) {
    $("cardGrid").innerHTML = `<div class="empty-state">No entries match these filters.</div>`;
    return;
  }
  if (state.sort !== "segment") {
    $("cardGrid").innerHTML = list.map(renderEntryCard).join("");
    return;
  }
  $("cardGrid").innerHTML = taxonomy.segments
    .map((segment) => {
      const group = list.filter((entry) => entry.segment === segment.key);
      if (!group.length) return "";
      return `
        <section class="segment-group">
          <div class="segment-group__title" style="--seg:${segment.color}">
            <h3>${escapeHtml(segment.label)}</h3>
            <span>${group.length}</span>
          </div>
          <div class="segment-group__grid">${group.map(renderEntryCard).join("")}</div>
        </section>
      `;
    })
    .join("");
}

function renderLineage(lineage = []) {
  if (!lineage.length) return "";
  return `
    <section class="detail-section">
      <h3>Paper-to-product lineage</h3>
      <div class="lineage-list">
        ${lineage
          .map(
            (item) => `
              <div>
                <strong>${escapeHtml(item.year)} · ${escapeHtml(item.author || item.authors)}</strong>
                <p>${escapeHtml(item.work || item.title)}</p>
                <small>${escapeHtml([item.venue, item.note].filter(Boolean).join(" - "))}</small>
              </div>
            `,
          )
          .join("")}
      </div>
    </section>
  `;
}

function openDetail(id) {
  const entry = entries.find((item) => item.id === id);
  if (!entry) return;
  const segment = lookup.segment.get(entry.segment);
  $("detailRoot").innerHTML = `
    <div class="detail-hero" style="--seg:${segment?.color || "#7dd3fc"}">
      <span>${escapeHtml(segment?.label || entry.segment)}</span>
      <h2>${escapeHtml(entry.name)}</h2>
      <p>${escapeHtml(entry.blurb)}</p>
      <a href="${escapeHtml(entry.url)}" target="_blank" rel="noreferrer">Open source</a>
      <small>${isNewEntry(entry) ? "New on the map. " : ""}${entry.verified_at ? `Last checked ${escapeHtml(formatDay(entry.verified_at))}` : "Not yet re-checked"}</small>
    </div>
    <section class="detail-section">
      <h3>Map position</h3>
      <div class="badge-row">
        ${(entry.layers || []).map((key) => badge(itemLabel("layer", key))).join("")}
        ${(entry.asset_classes || []).map((key) => badge(itemLabel("asset", key))).join("")}
        ${(entry.market_mechanisms || []).map((key) => badge(itemLabel("mechanism", key))).join("")}
        ${(entry.adapter_shapes || []).map((key) => badge(itemLabel("adapter", key))).join("")}
        ${entryVerticals(entry).map((key) => badge(itemLabel("vertical", key), "badge--vertical")).join("")}
        ${badge(itemLabel("region", entry.region))}
        ${entry.country ? badge(`HQ ${entry.country}`) : ""}
        ${entry.cost_tier ? badge(itemLabel("cost", entry.cost_tier)) : ""}
        ${entry.status ? badge(itemLabel("status", entry.status)) : ""}
      </div>
    </section>
    ${
      entry.origin || entry.notes
        ? `<section class="detail-section"><h3>Notes</h3><p>${escapeHtml([entry.origin, entry.notes].filter(Boolean).join(" "))}</p></section>`
        : ""
    }
    ${
      entry.notable?.length
        ? `<section class="detail-section"><h3>Notable</h3><ul>${entry.notable.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></section>`
        : ""
    }
    ${
      entry.lifecycle?.length || entry.pb_functions?.length || entry.pb_note
        ? `<section class="detail-section"><h3>Functions performed</h3>
            <div class="badge-row">${(entry.lifecycle || []).map((key) => badge(itemLabel("lifecycle", key))).join("")}</div>
            ${entry.pb_functions?.length ? `<p><strong>Prime-brokerage functions:</strong> ${entry.pb_functions.map((key) => escapeHtml(itemLabel("pb", key))).join(", ")}</p>` : ""}
            ${entry.pb_note ? `<p>${escapeHtml(entry.pb_note)}</p>` : ""}
          </section>`
        : ""
    }
    ${renderLineage(entry.lineage)}
    ${renderSourceList(entry.sources)}
  `;
  const permalink = new URL(window.location.pathname, window.location.origin);
  permalink.search = new URLSearchParams({ map: state.map, entry: entry.id });
  $("entryPermalink").href = permalink.href;
  $("entryShareStatus").textContent = "";
  $("detailDialog").showModal();
  window.gtag?.("event", "atlas_entry_open", { atlas_map: state.map, item_id: entry.id });
}

function renderSourceList(sources = []) {
  const safe = sources.filter((ref) => /^https:\/\//.test(ref.url || ""));
  if (!safe.length) return "";
  return `
    <section class="detail-section">
      <h3>Sources</h3>
      <ul class="source-refs">
        ${safe
          .map(
            (ref) => `<li><a href="${escapeHtml(ref.url)}" target="_blank" rel="noreferrer">${escapeHtml(ref.title || ref.url)}</a> <small>${escapeHtml([ref.provenance, ref.observed_date].filter(Boolean).join(", "))}</small></li>`,
          )
          .join("")}
      </ul>
    </section>
  `;
}

function statusLevel(key) {
  return (analysis.status_levels || []).find((level) => level.key === key);
}

function statusChip(key) {
  if (!key) return "";
  const level = statusLevel(key);
  return `<span class="status-chip status-chip--${escapeHtml(key)}" title="${escapeHtml(level?.description || "")}">${escapeHtml(level?.label || key)}</span>`;
}

function entryLink(name) {
  const entry = entries.find((item) => item.id === name || item.name === name);
  return entry ? `<button class="inline-entry" type="button" data-entry-id="${escapeHtml(entry.id)}">${escapeHtml(entry.name)}</button>` : `<span class="inline-name">${escapeHtml(name)}</span>`;
}

function renderStatusLegend(rootId) {
  const root = $(rootId);
  if (root) root.innerHTML = (analysis.status_levels || []).map((level) => statusChip(level.key)).join("");
}

function renderLifecycle() {
  const lifecycle = analysis.lifecycle;
  if (!lifecycle?.rows?.length) return;
  const comparators = lifecycle.comparators || [];
  $("lifecycleDescription").textContent = lifecycle.description || "";
  renderStatusLegend("lifecycleLegend");
  const head = `<tr><th scope="col">Function</th><th scope="col">Compute today</th>${comparators.map((item) => `<th scope="col">${escapeHtml(item.label)}</th>`).join("")}</tr>`;
  const body = lifecycle.rows
    .filter((row) => !state.filters.lifecycle.size || state.filters.lifecycle.has(row.key))
    .map(
      (row) => `
      <tr>
        <th scope="row">
          <strong>${escapeHtml(row.label)}</strong>
          <span class="lifecycle-layers">${(row.layers || []).map((key) => escapeHtml(itemLabel("layer", key).split(" — ")[0])).join(" · ")}</span>
        </th>
        <td class="lifecycle-compute">
          ${statusChip(row.status)}
          <p>${escapeHtml(row.compute)}</p>
          ${row.examples?.length ? `<div class="inline-entries">${row.examples.map(entryLink).join("")}</div>` : ""}
          ${row.difference ? `<p class="lifecycle-diff"><strong>Differs:</strong> ${escapeHtml(row.difference)}</p>` : ""}
        </td>
        ${comparators.map((item) => `<td>${escapeHtml(row.comparators?.[item.key] || "")}</td>`).join("")}
      </tr>`,
    )
    .join("");
  $("lifecycleTable").innerHTML = `<thead>${head}</thead><tbody>${body}</tbody>`;
}

function renderCapabilityMatrix() {
  renderStatusMatrix(analysis.capability_matrix, "capability", "Capability");
}

function renderEconomicOverlay() {
  renderStatusMatrix(analysis.economic_overlay, "overlay", "Economic function");
}

function renderStatusMatrix(matrix, prefix, rowHeading) {
  if (!matrix?.rows?.length) return;
  $(`${prefix}Description`).textContent = matrix.description || "";
  renderStatusLegend(`${prefix}Legend`);
  const columns = matrix.columns || [];
  const head = `<tr><th scope="col">${escapeHtml(rowHeading)}</th>${columns.map((col) => `<th scope="col">${escapeHtml(col.label)}</th>`).join("")}</tr>`;
  const body = matrix.rows
    .map(
      (row) => `
      <tr>
        <th scope="row"><strong>${escapeHtml(row.label)}</strong>${row.why ? `<span>${escapeHtml(row.why)}</span>` : ""}</th>
        ${columns
          .map((col) => {
            const cell = row.cells?.[col.key] || {};
            return `<td>${statusChip(cell.status)}<p>${escapeHtml(cell.note || "")}</p></td>`;
          })
          .join("")}
      </tr>`,
    )
    .join("");
  $(`${prefix}Table`).innerHTML = `<thead>${head}</thead><tbody>${body}</tbody>`;
}

const DEAL_KINDS = { acquisition: "Acquisition", raise: "Raise", ipo: "IPO", debt: "Debt financing" };

function dealParties(deal) {
  if (!deal.counterparty) return "";
  const verb = { acquisition: "Acquired by", raise: "Led by", debt: "Lenders:" }[deal.kind] || "With";
  return `${verb} ${deal.counterparty}`;
}

function renderDemandWaves() {
  const waves = analysis.demand_waves;
  if (!waves?.items?.length) return;
  $("wavesDescription").textContent = waves.description || "";
  const visible = state.view === "overview" ? waves.items.slice(0, 4) : waves.items;
  $("wavesCount").textContent = visible.length < waves.items.length ? `${visible.length} of ${waves.items.length} waves` : `${waves.items.length} waves`;
  $("wavesGrid").innerHTML = visible
    .map(
      (wave) => `
      <article class="analysis-card">
        <div class="analysis-card__top">
          <span class="verdict-chip">${escapeHtml(waves.kinds?.[wave.kind] || wave.kind)}</span>
        </div>
        <strong>${escapeHtml(wave.label)}</strong>
        <p>${escapeHtml(wave.forming)}</p>
        <dl>
          <dt>Could be made easier (hypothesis)</dt><dd>${escapeHtml(wave.friction || "")}</dd>
          <dt>Capital and competitors</dt><dd>${escapeHtml(wave.capital || "")}</dd>
          <dt>Customer adoption and spending</dt><dd>${escapeHtml(wave.adoption || "Not yet sourced.")}</dd>
        </dl>
        ${renderInlineSources(wave.sources)}
      </article>`,
    )
    .join("");
  $("wavesCandidates").innerHTML = (waves.candidates || []).map((item) => `<li><strong>${escapeHtml(item.label)}</strong> ${escapeHtml(item.friction)}</li>`).join("");
  $("wavesCandidatesBlock").hidden = !(waves.candidates || []).length;
}

function renderDeals() {
  const tracker = analysis.deals;
  if (!tracker?.items?.length) return;
  $("dealsDescription").textContent = tracker.description || "";
  const all = [...tracker.items].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const kinds = ["all", ...Object.keys(DEAL_KINDS).filter((kind) => all.some((deal) => deal.kind === kind))];
  if (!kinds.includes(state.dealKind)) state.dealKind = "all";
  $("dealsFilter").innerHTML = kinds
    .map((kind) => `<button type="button" data-deal-kind="${kind}" aria-pressed="${kind === state.dealKind}">${kind === "all" ? "All" : escapeHtml(DEAL_KINDS[kind])}</button>`)
    .join("");
  const matching = all.filter((deal) => state.dealKind === "all" || deal.kind === state.dealKind);
  const visible = state.view === "overview" ? matching.slice(0, 8) : matching;
  $("dealsCount").textContent = visible.length < matching.length ? `${visible.length} of ${matching.length} deals` : `${matching.length} deals`;
  $("dealsList").innerHTML = visible
    .map((deal) => {
      const terms = [deal.amount, deal.valuation ? `${deal.valuation} valuation` : "", deal.status].filter(Boolean).join(" · ");
      const onMap = deal.entity && entries.some((item) => item.id === deal.entity);
      const target = onMap ? `<button class="inline-entry" type="button" data-entry-id="${escapeHtml(deal.entity)}">${escapeHtml(deal.target)}</button>` : /^https:\/\//.test(deal.target_url || "") ? `<a class="deal-target" href="${escapeHtml(deal.target_url)}" target="_blank" rel="noreferrer">${escapeHtml(deal.target)}</a>` : `<span class="inline-name">${escapeHtml(deal.target)}</span>`;
      return `
      <li class="launch-row">
        <time datetime="${escapeHtml(deal.date)}">${escapeHtml(deal.date)}</time>
        <span class="launch-kind launch-kind--${escapeHtml(deal.kind)}">${escapeHtml(DEAL_KINDS[deal.kind] || deal.kind)}</span>
        <div>
          <strong>${target}</strong>${deal.startup ? ` <span class="deal-startup">startup</span>` : ""}
          <p>${escapeHtml([dealParties(deal), terms].filter(Boolean).join(". "))}</p>
          ${deal.note ? `<p>${escapeHtml(deal.note)}</p>` : ""}
          ${/^https:\/\//.test(deal.url || "") ? `<a href="${escapeHtml(deal.url)}" target="_blank" rel="noreferrer">${escapeHtml(deal.provenance || "source")}</a>` : ""}
        </div>
      </li>`;
    })
    .join("");
}

function renderPrimeBrokerage() {
  const pb = analysis.prime_brokerage;
  if (!pb?.functions?.length) return;
  $("primeBrokerDescription").textContent = pb.description || "";
  $("primeBrokerVerdict").innerHTML = pb.verdict ? `<strong>Verdict.</strong> ${escapeHtml(pb.verdict)}` : "";
  $("primeBrokerGrid").innerHTML = pb.functions
    .map(
      (fn, index) => `
      <article class="analysis-card">
        <div class="analysis-card__top">
          <span class="analysis-card__rank">${index + 1}</span>
          ${statusChip(fn.status)}
        </div>
        <strong>${escapeHtml(fn.label)}</strong>
        <p>${escapeHtml(fn.finding)}</p>
        ${fn.performers?.length ? `<div class="inline-entries"><span>Who does it</span>${fn.performers.map(entryLink).join("")}</div>` : ""}
        ${fn.traditional_analog ? `<p class="analysis-card__meta"><strong>Traditional analog:</strong> ${escapeHtml(fn.traditional_analog)}</p>` : ""}
        ${fn.constraint ? `<p class="analysis-card__meta"><strong>Constraint:</strong> ${escapeHtml(fn.constraint)}</p>` : ""}
        ${renderInlineSources(fn.sources)}
      </article>`,
    )
    .join("");
  $("primeBrokerExclusions").innerHTML = pb.not_prime_brokers
    ? `<strong>Not classified as prime brokers.</strong> ${escapeHtml(pb.not_prime_brokers.note)} ${(pb.not_prime_brokers.entries || []).map(entryLink).join("")}`
    : "";
}

function renderInlineSources(sources = []) {
  const safe = sources.filter((ref) => /^https:\/\//.test(ref.url || ""));
  if (!safe.length) return "";
  return `<ul class="analysis-sources">${safe.map((ref) => `<li><a href="${escapeHtml(ref.url)}" target="_blank" rel="noreferrer">${escapeHtml(ref.title || ref.url)}</a> <small>${escapeHtml([ref.provenance, ref.observed_date].filter(Boolean).join(", "))}</small></li>`).join("")}</ul>`;
}

function renderMissingCapabilities() {
  const gaps = analysis.missing_capabilities;
  if (!gaps?.items?.length) return;
  $("gapsDescription").textContent = gaps.description || "";
  const visible = state.view === "overview" ? gaps.items.slice(0, 4) : gaps.items;
  $("gapsCount").textContent = state.view === "overview" ? `${visible.length} of ${gaps.items.length}` : `${gaps.items.length} capabilities`;
  $("gapsGrid").innerHTML = visible
    .map(
      (gap) => `
      <article class="analysis-card">
        <div class="analysis-card__top">
          <span class="analysis-card__rank">${escapeHtml(gap.rank)}</span>
          <span class="verdict-chip verdict-chip--${escapeHtml(gap.reading)}">${escapeHtml(gaps.readings?.[gap.reading] || gap.reading)}</span>
          ${statusChip(gap.status)}
        </div>
        <strong>${escapeHtml(gap.label)}</strong>
        <p>${escapeHtml(gap.why_missing)}</p>
        <dl>
          <dt>Physical or contractual cause</dt><dd>${escapeHtml(gap.structural_cause || "")}</dd>
          <dt>Demand evidence</dt><dd>${escapeHtml(gap.demand_evidence || "")}</dd>
          <dt>Would change the reading</dt><dd>${escapeHtml(gap.tripwire || "")}</dd>
        </dl>
        ${renderInlineSources(gap.sources)}
      </article>`,
    )
    .join("");
}

function renderDiscovery() {
  const discovery = analysis.customer_discovery;
  if (!discovery?.audiences?.length) return;
  $("discoveryDescription").textContent = discovery.description || "";
  $("discoveryGrid").innerHTML = discovery.audiences
    .map(
      (audience) => `
      <article class="analysis-card">
        <strong>${escapeHtml(audience.label)}</strong>
        <p>${escapeHtml(audience.who || "")}</p>
        <ol>${(audience.questions || []).map((q) => `<li>${escapeHtml(q)}</li>`).join("")}</ol>
        ${audience.disqualifiers?.length ? `<p class="analysis-card__meta"><strong>Stop if:</strong> ${audience.disqualifiers.map(escapeHtml).join(" · ")}</p>` : ""}
      </article>`,
    )
    .join("");
  $("discoveryRules").innerHTML = (discovery.rules || []).map((rule) => `<li>${escapeHtml(rule)}</li>`).join("");
}

function renderLaunchTracker() {
  const tracker = analysis.launch_tracker;
  if (!tracker?.events?.length) return;
  $("launchDescription").textContent = tracker.description || "";
  const kinds = tracker.kinds || [];
  const kindLabel = (key) => kinds.find((kind) => kind.key === key)?.label || key;
  const events = [...tracker.events].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const visible = state.view === "overview" ? events.slice(0, 8) : events;
  $("launchCount").textContent = state.view === "overview" ? `${visible.length} of ${events.length} events` : `${events.length} events`;
  $("launchList").innerHTML = visible
    .map(
      (event) => `
      <li class="launch-row">
        <time datetime="${escapeHtml(event.date)}">${escapeHtml(event.date)}</time>
        <span class="launch-kind launch-kind--${escapeHtml(event.kind)}">${escapeHtml(kindLabel(event.kind))}</span>
        <div>
          <strong>${event.entity ? entryLink(event.entity) : ""}</strong>
          <p>${escapeHtml(event.summary)}</p>
          ${/^https:\/\//.test(event.url || "") ? `<a href="${escapeHtml(event.url)}" target="_blank" rel="noreferrer">${escapeHtml(event.provenance || "source")}</a>` : ""}
        </div>
      </li>`,
    )
    .join("");
  $("launchWatch").innerHTML = (tracker.watchlist || [])
    .map((item) => `<li><strong>${escapeHtml(item.label)}</strong> ${escapeHtml(item.signal)}</li>`)
    .join("");
}

function renderNoGo() {
  const record = analysis.no_go_record;
  if (!record?.items?.length) return;
  $("noGoDescription").textContent = record.description || "";
  $("noGoGrid").innerHTML = record.items
    .map(
      (item) => `
      <article class="analysis-card">
        <div class="analysis-card__top">
          <span class="verdict-chip verdict-chip--${escapeHtml(item.outcome)}">${escapeHtml(item.outcome_label || item.outcome)}</span>
          <small>${escapeHtml(item.decided)}</small>
        </div>
        <strong>${escapeHtml(item.label)}</strong>
        <p>${escapeHtml(item.finding)}</p>
        <dl>
          <dt>Revive only if</dt><dd>${escapeHtml(item.revive_if || "")}</dd>
          <dt>This review</dt><dd>${escapeHtml(item.this_review || "")}</dd>
        </dl>
      </article>`,
    )
    .join("");
}

function renderAnalysis() {
  renderLifecycle();
  renderCapabilityMatrix();
  renderPrimeBrokerage();
  renderMissingCapabilities();
  renderDiscovery();
  renderLaunchTracker();
  renderNoGo();
  renderEconomicOverlay();
  renderDemandWaves();
  renderDeals();
}

function collectLiterature() {
  const recent = (literature.recent_signals || []).map((item) => ({
    type: "Recent signal",
    year: item.year,
    published_date: item.published_date,
    title: item.title,
    authors: item.authors,
    venue: item.venue,
    url: item.url,
    note: item.signal,
    implication: item.map_implication,
  }));
  const ghostRefs = (unbuilt.items || []).flatMap((item) =>
    (item.literature || []).map((ref) => ({
      type: "Open gap reference",
      year: ref.year,
      title: ref.work,
      authors: ref.author,
      url: ref.url,
      venue: ref.venue || item.name,
      note: item.wall,
      implication: `Maps to ${itemLabel("segment", item.maps_to?.segment)}.`,
    })),
  );
  const lineage = entries.flatMap((entry) =>
    (entry.lineage || []).map((ref) => ({
      type: "Built lineage",
      year: ref.year,
      title: ref.work || ref.title,
      authors: ref.author || ref.authors,
      venue: ref.venue || entry.name,
      note: ref.note,
      implication: `Product: ${entry.name}.`,
    })),
  );
  return [...recent, ...ghostRefs, ...lineage].sort((a, b) => String(b.published_date || b.year || "").localeCompare(String(a.published_date || a.year || "")) || a.title.localeCompare(b.title));
}

function renderLiterature() {
  const papers = collectLiterature();
  $("literatureDescription").textContent = literature.description || "";
  $("literatureCount").textContent = `${papers.length} signals`;
  $("literatureSources").innerHTML = (literature.sources || [])
    .map(
      (source) => `
        <a class="source-card" href="${escapeHtml(source.url)}" target="_blank" rel="noreferrer">
          <strong>${escapeHtml(source.name)}</strong>
          <span>${escapeHtml(source.type)}</span>
          <small>${escapeHtml((source.focus || []).join(" / "))}</small>
        </a>
      `,
    )
    .join("");
  $("literatureFeed").innerHTML = papers
    .map(
      (paper) => `
        <article class="paper-card">
          <div>
            <span>${escapeHtml(paper.type)}</span>
            <strong>${escapeHtml(paper.published_date || paper.year || "n.d.")}</strong>
          </div>
          <h3>${paper.url ? `<a href="${escapeHtml(paper.url)}" target="_blank" rel="noreferrer">${escapeHtml(paper.title)}</a>` : escapeHtml(paper.title)}</h3>
          <p>${escapeHtml(paper.authors || "")}</p>
          <small>${escapeHtml(paper.venue || "")}</small>
          ${paper.note ? `<p>${escapeHtml(paper.note)}</p>` : ""}
          ${paper.implication ? `<em>${escapeHtml(paper.implication)}</em>` : ""}
        </article>
      `,
    )
    .join("");
}

function ledgerMatchesState(item) {
  const mapsTo = item.maps_to || {};
  if (state.filters.segment.size && !state.filters.segment.has(mapsTo.segment)) return false;
  if (state.filters.layer.size && !intersects(mapsTo.layers || [], state.filters.layer)) return false;
  if (state.filters.asset.size && !intersects(mapsTo.asset_classes || [], state.filters.asset)) return false;
  if (taxonomy.verticals?.length && state.filters.vertical.size && !intersects(mapsTo.verticals || [], state.filters.vertical)) return false;
  if (!state.query) return true;
  const blob = [
    item.problem,
    item.why_now,
    item.forecast,
    item.falsifier,
    item.cheap_test,
    item.result,
    item.belief_update,
    item.public_artifact,
    ...(item.prior_art || []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return blob.includes(state.query.toLowerCase());
}

function renderResearchLedger() {
  const items = (researchLedger.items || []).filter(ledgerMatchesState);
  $("ledgerDescription").textContent = researchLedger.description || "";
  $("ledgerCount").textContent = `${items.length} ${items.length === 1 ? "loop" : "loops"}`;
  $("ledgerGrid").innerHTML = items
    .map((item) => {
      const mapsTo = item.maps_to || {};
      const tags = [
        mapsTo.segment ? badge(itemLabel("segment", mapsTo.segment)) : "",
        ...(mapsTo.layers || []).slice(0, 2).map((key) => badge(itemLabel("layer", key))),
        ...(mapsTo.asset_classes || []).slice(0, 2).map((key) => badge(itemLabel("asset", key))),
        ...(mapsTo.verticals || []).slice(0, 2).map((key) => badge(itemLabel("vertical", key), "badge--vertical")),
      ].join("");
      return `
        <article class="ledger-card">
          <div class="ledger-card__top">
            <span class="status-badge">${escapeHtml(item.status || "open")}</span>
            <strong>${escapeHtml(item.problem)}</strong>
          </div>
          <dl>
            <dt>Why now</dt><dd>${escapeHtml(item.why_now || "")}</dd>
            <dt>Forecast</dt><dd>${escapeHtml(item.forecast || "")}</dd>
            <dt>Falsifier</dt><dd>${escapeHtml(item.falsifier || "")}</dd>
            <dt>Cheap test</dt><dd>${escapeHtml(item.cheap_test || "")}</dd>
            <dt>Update</dt><dd>${escapeHtml([item.result, item.belief_update].filter(Boolean).join(" "))}</dd>
          </dl>
          ${(item.prior_art || []).length ? `<ul>${item.prior_art.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>` : ""}
          ${item.public_artifact ? `<p class="ledger-card__artifact">${/^https:\/\//.test(item.public_artifact) ? `<a href="${escapeHtml(item.public_artifact)}" target="_blank" rel="noreferrer">Read the research note</a>` : escapeHtml(item.public_artifact)}</p>` : ""}
          ${tags ? `<div class="badge-row">${tags}</div>` : ""}
        </article>
      `;
    })
    .join("");
}

function renderUnbuilt() {
  const items = unbuilt.items || [];
  $("unbuiltDescription").textContent = unbuilt.description || "";
  $("unbuiltCount").textContent = `${items.length} ${activeMap().unbuiltCountLabel}`;
  const visible = state.view === "overview" ? items.slice(0, 4) : items;
  $("unbuiltGrid").innerHTML = visible
    .map((item) => {
      const refs = (item.literature || [])
        .map((ref) => `<li>${escapeHtml(ref.author)} (${escapeHtml(ref.year)}), <em>${/^https:\/\//.test(ref.url || "") ? `<a href="${escapeHtml(ref.url)}" target="_blank" rel="noreferrer">${escapeHtml(ref.work)}</a>` : escapeHtml(ref.work)}</em>${ref.venue ? `, ${escapeHtml(ref.venue)}` : ""}</li>`)
        .join("");
      const liveLinks =
        item.id === "policy-analysis-market"
          ? `<div class="built-links"><span>Fulfilled by</span><button data-entry-id="kalshi" type="button">Kalshi</button><button data-entry-id="polymarket" type="button">Polymarket</button></div>`
          : "";
      return `
        <article class="unbuilt-card">
          <div class="unbuilt-card__top">
            <span class="status-badge">${escapeHtml(item.status)}</span>
            <strong>${escapeHtml(item.name)}</strong>
          </div>
          <p>${escapeHtml(item.blurb)}</p>
          <ul>${refs}</ul>
          <dl>
            <dt>Nearest attempt</dt><dd>${escapeHtml(item.nearest_attempts)}</dd>
            <dt>Wall</dt><dd>${escapeHtml(item.wall)}</dd>
            <dt>Unlock</dt><dd>${escapeHtml(item.unlock)}</dd>
            ${item.buyer ? `<dt>Who pays</dt><dd>${escapeHtml(item.buyer)}</dd>` : ""}
            ${item.commercial_verdict ? `<dt>Commercial view</dt><dd>${escapeHtml(item.commercial_verdict)}</dd>` : ""}
            ${item.tripwires?.length ? `<dt>Tripwires</dt><dd>${item.tripwires.map((t) => escapeHtml(t)).join(" · ")}</dd>` : ""}
          </dl>
          ${item.reviewed_at ? `<small>Reviewed ${escapeHtml(item.reviewed_at)} · source facts and analysis are distinguished in the note.</small>` : ""}
          ${item.sources?.length ? `<ul>${item.sources.filter((ref) => /^https:\/\//.test(ref.url || "")).map((ref) => `<li><a href="${escapeHtml(ref.url)}" target="_blank" rel="noreferrer">${escapeHtml(ref.title)}</a> <small>(${escapeHtml(ref.provenance)}, ${escapeHtml(ref.observed_date)})</small></li>`).join("")}</ul>` : ""}
          ${/^https:\/\//.test(item.research_note || "") ? `<p><a href="${escapeHtml(item.research_note)}" target="_blank" rel="noreferrer">Read the commercial assessment →</a></p>` : ""}
          ${liveLinks}
        </article>
      `;
    })
    .join("");
}

function renderAll() {
  renderMapChrome();
  renderStats();
  renderDirectorySummary();
  renderFlowLegend();
  renderFacets();
  renderMatrix();
  renderAssetRail();
  renderVerticalRail();
  renderVerticalMaturity();
  renderMarketStructure();
  renderDirectory();
  renderResearchLedger();
  renderLiterature();
  renderUnbuilt();
  renderAnalysis();
  updateViewVisibility();
  $("searchInput").value = state.query;
  $("stackOnly").checked = state.stackOnly;
  $("sortSelect").value = state.sort;
}

function rerenderWithUrl() {
  writeUrlState();
  renderAll();
}

function toggleSet(set, key) {
  if (set.has(key)) set.delete(key);
  else set.add(key);
}

function bindEvents() {
  $("dealsFilter").addEventListener("click", (event) => {
    const button = event.target.closest("[data-deal-kind]");
    if (!button) return;
    state.dealKind = button.dataset.dealKind;
    renderDeals();
  });
  $("mapSwitcher").addEventListener("click", (event) => {
    const button = event.target.closest("[data-map-key]");
    if (!button || button.dataset.mapKey === state.map) return;
    state.map = button.dataset.mapKey;
    window.gtag?.("event", "atlas_map_select", { atlas_map: state.map });
    state.view = "overview";
    state.query = "";
    state.stackOnly = false;
    state.sort = "segment";
    for (const key of Object.keys(state.filters)) state.filters[key].clear();
    loadActiveDataset()
      .then(() => {
        writeUrlState();
        renderAll();
      })
      .catch((error) => {
        console.error(error);
        document.body.innerHTML = `<main class="fatal"><h1>Could not load the map</h1><p>${escapeHtml(error.message)}</p></main>`;
      });
  });
  $("viewSwitcher").addEventListener("click", (event) => {
    const button = event.target.closest("[data-view-key]");
    if (!button || button.dataset.viewKey === state.view) return;
    setView(button.dataset.viewKey);
    rerenderWithUrl();
    window.gtag?.("event", "atlas_view_select", { atlas_map: state.map, atlas_view: state.view });
  });
  $("searchInput").addEventListener("input", (event) => {
    state.query = event.target.value.trim();
    state.view = "directory";
    rerenderWithUrl();
  });
  $("stackOnly").addEventListener("change", (event) => {
    state.stackOnly = event.target.checked;
    rerenderWithUrl();
  });
  $("sortSelect").addEventListener("change", (event) => {
    state.sort = event.target.value;
    rerenderWithUrl();
  });
  $("clearFilters").addEventListener("click", () => {
    state.query = "";
    state.stackOnly = false;
    state.sort = "segment";
    for (const key of Object.keys(state.filters)) state.filters[key].clear();
    rerenderWithUrl();
  });
  $("directoryCategoryBars").addEventListener("click", (event) => {
    const button = event.target.closest("[data-summary-segment]");
    if (!button) return;
    for (const key of Object.keys(state.filters)) state.filters[key].clear();
    state.query = "";
    state.stackOnly = false;
    state.filters.segment.add(button.dataset.summarySegment);
    setView("directory");
    rerenderWithUrl();
    $("directoryMain").querySelector('[data-view-key="directory"]').focus();
    window.gtag?.("event", "atlas_view_select", { atlas_map: state.map, atlas_view: state.view });
  });
  $("copyEntryLink").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("entryPermalink").href);
      $("entryShareStatus").textContent = "Link copied.";
    } catch {
      $("entryShareStatus").textContent = "Use the permalink to copy the address.";
    }
  });
  document.body.addEventListener("click", (event) => {
    const facetButton = event.target.closest("[data-facet][data-key]");
    if (facetButton) {
      toggleSet(state.filters[facetButton.dataset.facet], facetButton.dataset.key);
      state.view = "directory";
      rerenderWithUrl();
      return;
    }
    const matrixButton = event.target.closest("[data-matrix-segment]");
    if (matrixButton) {
      state.filters.segment = new Set([matrixButton.dataset.matrixSegment]);
      state.filters.layer = new Set([matrixButton.dataset.matrixLayer]);
      state.view = "directory";
      rerenderWithUrl();
      document.querySelector(".directory")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const assetButton = event.target.closest("[data-asset]");
    if (assetButton) {
      toggleSet(state.filters.asset, assetButton.dataset.asset);
      state.view = "directory";
      rerenderWithUrl();
      return;
    }
    const verticalButton = event.target.closest("[data-vertical]");
    if (verticalButton) {
      toggleSet(state.filters.vertical, verticalButton.dataset.vertical);
      state.view = "directory";
      rerenderWithUrl();
      return;
    }
    const clearButton = event.target.closest("[data-clear-facet]");
    if (clearButton) {
      const facet = clearButton.dataset.clearFacet;
      const value = clearButton.dataset.clearValue;
      if (facet === "query") state.query = "";
      else if (facet === "stack") state.stackOnly = false;
      else state.filters[facet].delete(value);
      rerenderWithUrl();
      return;
    }
    const entryButton = event.target.closest("[data-entry-id]");
    if (entryButton) openDetail(entryButton.dataset.entryId);
  });
  $("closeDialog").addEventListener("click", () => $("detailDialog").close());
  $("detailDialog").addEventListener("click", (event) => {
    if (event.target === $("detailDialog")) $("detailDialog").close();
  });
}

async function loadActiveDataset() {
  const paths = activeMap().paths;
  [taxonomy, entries, unbuilt, literature, marketStructure, researchLedger] = await Promise.all([
    loadJson(paths.taxonomy),
    loadJson(paths.entries),
    loadJson(paths.unbuilt),
    loadJson(paths.literature),
    loadJson(paths.marketStructure),
    loadJson(paths.researchLedger),
  ]);
  analysis = paths.analysis ? await loadJson(paths.analysis) : {};
  buildLookup();
}

async function init() {
  try {
    readUrlState();
    await loadActiveDataset();
    bindEvents();
    renderAll();
    const entry = new URLSearchParams(window.location.search).get("entry");
    if (entry) openDetail(entry);
  } catch (error) {
    console.error(error);
    document.body.innerHTML = `<main class="fatal"><h1>Could not load the map</h1><p>${escapeHtml(error.message)}</p></main>`;
  }
}

init();
