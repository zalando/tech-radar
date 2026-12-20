const $ = id => document.getElementById(id);
const pretty = value => JSON.stringify(value, null, 2);
const defaults = {
  title: "Technology Radar", date: "Sample edition", repo_url: "#",
  width: 1450, height: 1000, scale: 1,
  print_layout: true, print_ring_descriptions_table: false, links_in_new_tabs: true,
  colors: { background: "#ffffff", grid: "#dddde0", inactive: "#dddddd" },
  font_family: "Arial, Helvetica",
  legend_column_width: 140, legend_line_height: 10,
  title_offset: { x: -675, y: -420 }, footer_offset: { x: -155, y: 450 },
  quadrants: ["Languages", "Infrastructure", "Datastores", "Data Management"].map(name => ({ name })),
  rings: [
    { name: "ADOPT", color: "#5ba300", description: "Use in production." },
    { name: "TRIAL", color: "#009eb0", description: "Try on a small project." },
    { name: "ASSESS", color: "#c7ba00", description: "Explore the trade-offs." },
    { name: "HOLD", color: "#e09b96", description: "Avoid for new projects." }
  ],
  entries: Array.from({ length: 48 }, (_, i) => ({
    label: ["Atlas", "Birch", "Cobalt", "Delta", "Echo"][i % 5] + " " + (i + 1),
    quadrant: i % 4, ring: Math.floor(i / 4) % 4, active: i % 5 !== 0, moved: i % 4 - 1
  }))
};

let config = structuredClone(defaults);
let baseline = structuredClone(defaults);
let mode = "controls";
let selected = 0;
let timer, simulation, renderedOffsets;
let valid = true;

function check(ok, message) {
  if (!ok) throw new Error(message);
}

function validate(c) {
  check(c && typeof c === "object" && !Array.isArray(c), "Expected a configuration object.");
  const index = (n, list) => Number.isInteger(n) && n >= 0 && n < list.length;
  const point = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const color = s => typeof s === "string" && CSS.supports("color", s);
  function link(s) {
    if (s) check(typeof s === "string" && /^https?:$/.test(new URL(s, "https://example.org").protocol),
      "Use HTTP, HTTPS or relative links.");
  }
  for (const key of ["width", "height", "scale", "legend_column_width", "legend_line_height"]) {
    check(Number.isFinite(c[key]) && c[key] > 0, key + " must be a positive number.");
  }
  for (const key of ["print_layout", "links_in_new_tabs", "print_ring_descriptions_table"]) {
    check(typeof c[key] === "boolean", key + " must be true or false.");
  }
  for (const key of ["title", "date", "font_family", "repo_url"]) {
    check(typeof c[key] === "string", key + " must be text.");
  }
  link(c.repo_url);
  check(c.colors && ["background", "grid", "inactive"].every(k => color(c.colors[k])), "Check background, grid and inactive colors.");
  check(point(c.title_offset) && point(c.footer_offset), "Title and footer offsets require numeric x and y.");
  check(!("legend_offset" in c) || (Array.isArray(c.legend_offset) && c.legend_offset.every(p => p === null || point(p))),
    "legend_offset must contain {x, y} positions or null for automatic placement.");
  check(Array.isArray(c.quadrants) && c.quadrants.length && c.quadrants.every(q => q && typeof q.name === "string"),
    "Provide at least one named quadrant.");
  check(Array.isArray(c.rings) && c.rings.length && c.rings.every(r => r && typeof r.name === "string" && color(r.color)),
    "Each ring needs a name and color.");
  check(!("zoomed_quadrant" in c) || index(c.zoomed_quadrant, c.quadrants), "Invalid zoomed_quadrant index.");
  check(Array.isArray(c.entries), "Provide an entries array.");
  c.entries.forEach((e, i) => {
    check(e && typeof e.label === "string" && index(e.ring, c.rings) && index(e.quadrant, c.quadrants),
      `entries[${i}] needs a label and valid zero-based ring and quadrant indices.`);
    check(!("active" in e) || typeof e.active === "boolean", `entries[${i}].active must be true or false.`);
    check(!("moved" in e) || [-1, 0, 1, 2].includes(e.moved), `Invalid entries[${i}].moved value.`);
    link(e.link);
  });
}

function status(message, type) {
  $("status").textContent = message;
  $("status").className = type || "";
  valid = type !== "error";
  for (const id of ["download", "format", "settings"]) $(id).disabled = !valid;
}

function fit() {
  const canvas = $("canvas"), viewport = $("viewport");
  const w = canvas.offsetWidth, h = canvas.offsetHeight;
  if (!w || !h) return;
  const ratio = $("zoom").value === "fit" ?
    Math.min(viewport.clientWidth / w, viewport.clientHeight / h) : Number($("zoom").value);
  canvas.style.transform = `scale(${ratio})`;
  $("frame").style.width = w * ratio + "px";
  $("frame").style.height = h * ratio + "px";
  $("size").textContent = `${w} × ${h} · ${Math.round(ratio * 100)}%`;
}

function render() {
  const c = structuredClone(config);
  c.svg = "preview-radar";
  if (simulation) simulation.stop();
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.id = c.svg;
  $("canvas").replaceChildren(svg);
  $("canvas").style.width = c.width * c.scale + "px";
  simulation = radar_visualization(c);
  renderedOffsets = c.legend_offset;
  if (c.print_ring_descriptions_table) $("canvas").append(document.querySelector("body > .radar-table"));
  $("stats").textContent = `${c.quadrants.length} quadrants · ${c.rings.length} rings · ${c.entries.length} technologies`;
  fit();
}

function update(next, delay) {
  try {
    validate(next);
  } catch (error) {
    status(error.message, "error");
    return false;
  }
  clearTimeout(timer);
  config = next;
  selected = Math.min(selected, Math.max(0, config.entries.length - 1));
  if (config.rings.length > 12) status("Narrow rings may overlap markers.", "warning");
  else if (config.print_layout && (config.width < 1400 || config.height < 920 || config.quadrants.length > 8))
    status("Some legends or labels may extend beyond the canvas.", "warning");
  else status("Configuration valid");
  timer = setTimeout(render, delay);
  return true;
}

// Use paths for both nested objects and array items, e.g. rings.0.color.
function read(obj, path) {
  return path.split(".").reduce((v, k) => v == null ? undefined : v[k], obj);
}

function write(obj, path, value) {
  const keys = path.split(".");
  const last = keys.pop();
  const parent = keys.reduce((v, k) => v[k], obj);
  if (value === undefined) delete parent[last];
  else parent[last] = value;
}

function element(parent, tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
}

function options(select, values) {
  values.forEach(([value, text]) => { element(select, "option", text).value = value; });
}

// Keep each ring together when assigning quadrants, and vice versa. Carry
// the cursor across groups so their remainders don't all land in sector 0.
function distribute(entries, key, count) {
  const target = key === "quadrants" ? "quadrant" : "ring";
  const group = target === "quadrant" ? "ring" : "quadrant";
  const ordered = entries.slice().sort((a, b) => a[group] - b[group]);
  ordered.forEach((entry, i) => { entry[target] = i % count; });
}

function fields() {
  const root = $("fields");
  const open = Array.from(root.children, d => d.open);
  const scroll = root.scrollTop;
  root.replaceChildren();
  let group;
  function section(title, hint) {
    group = element(root, "details");
    group.open = open.length ? open[root.children.length - 1] : root.children.length === 1;
    element(group, "summary", title);
    element(group, "p", hint);
  }
  function field(path, title, type, choices) {
    const row = element(group, "div");
    row.className = "field";
    const label = element(row, "label", title);
    label.htmlFor = "field-" + path;
    const reset = element(row, "button", "↺");
    const initial = read(baseline, path);
    reset.title = "Reset " + path + " to " + (initial === undefined ? "automatic" : initial);
    const wrap = element(row, "div");
    wrap.className = "value";
    const value = read(config, path);
    let slider;
    if (type === "number" && choices) {
      slider = element(wrap, "input");
      slider.type = "range";
      [slider.min, slider.max, slider.step] = choices;
      slider.value = value;
      slider.setAttribute("aria-label", title + " slider");
    }
    const input = element(wrap, type === "select" ? "select" : "input");
    input.id = label.htmlFor;
    if (type === "select") options(input, choices);
    else input.type = type || "text";
    if (type === "checkbox") input.checked = value;
    else input.value = value === undefined ? "" : value;
    if (type === "number") input.step = "any";
    const key = element(row, "span", path);
    key.className = "key";
    function mark() {
      const changed = read(config, path) !== initial;
      label.classList.toggle("changed", changed);
      reset.disabled = !changed || (initial === undefined && !["zoomed_quadrant","link","description","active","moved"].includes(path.split(".").pop()));
    }
    mark();
    reset.onclick = () => {
      const next = structuredClone(config);
      write(next, path, initial);
      if (update(next, 0)) fields();
    };
    input.oninput = () => {
      let v = input.value;
      if (type === "number") v = input.valueAsNumber;
      if (type === "checkbox") v = input.checked;
      if (type === "select") v = v === "" ? undefined : Number(v);
      if (slider) slider.value = v;
      const next = structuredClone(config);
      write(next, path, v);
      if (update(next, type === "checkbox" || type === "select" ? 0 : 120)) mark();
    };
    input.onblur = () => {
      if (!valid) { update(config, 0); fields(); }
      else if (path.endsWith(".name") || path.endsWith(".label")) {
        const [list, index] = path.split(".");
        const target = {entries: "entries", quadrants: "quadrant", rings: "ring"}[list];
        const select = list === "entries" ? root.querySelector('[aria-label="Technology"]') : $("field-entries." + selected + "." + target);
        const text = list === "entries" ? input.value : index + " · " + input.value;
        if (select) select.options[index].text = text;
        if (list === "quadrants") $("field-zoomed_quadrant").options[Number(index) + 1].text = text;
      }
    };
    if (slider) slider.oninput = () => { input.value = slider.value; input.oninput(); };
  }
  section("General", "Print layout adds the title, legends, ring labels and numbered markers. Turn it off to see inactive technologies fade.");
  field("title", "Radar title");
  field("date", "Edition or date");
  field("repo_url", "Title link");
  field("print_layout", "Print layout", "checkbox");
  field("print_ring_descriptions_table", "Show ring descriptions below", "checkbox");
  field("links_in_new_tabs", "Open technology links in new tabs", "checkbox");
  section("Dimensions", "Width and height set the canvas. Scale multiplies both the canvas and its contents. Use Actual size to see the difference.");
  field("width", "Width", "number", [800, 2400, 10]);
  field("height", "Height", "number", [600, 2000, 10]);
  field("scale", "Scale", "number", [0.25, 2, 0.05]);
  section("Appearance", "Grid controls both the circles and dividing lines. Inactive color applies outside print layout.");
  for (const key of ["background", "grid", "inactive"]) field("colors." + key, key, "color");
  field("font_family", "Font family");
  const names = list => list.map((item, i) => [i, i + " · " + item.name]);
  function resize(key, max) {
    const initial = baseline[key].length;
    const row = element(group, "div");
    row.className = "field";
    const label = element(row, "label", "Number of " + key + " ");
    const select = element(label, "select");
    options(select, Array.from({length: Math.max(max, initial, config[key].length)}, (_, i) => [i + 1, i + 1]));
    select.value = config[key].length;
    const reset = element(row, "button", "↺ " + initial);
    reset.title = "Reset number of " + key + " to " + initial;
    reset.setAttribute("aria-label", reset.title);
    reset.disabled = config[key].length === initial;
    label.classList.toggle("changed", !reset.disabled);
    reset.onclick = () => changeCount(initial);
    select.onchange = () => changeCount(Number(select.value));
    function changeCount(count) {
      const next = structuredClone(config);
      const list = next[key];
      list.splice(count);
      while (list.length < count) {
        const original = baseline[key][list.length];
        const name = (key === "rings" ? "Ring " : "Quadrant ") + (list.length + 1);
        list.push(original ? structuredClone(original) :
          key === "rings" ? { name, color: "#5769ad", description: "" } : { name });
      }
      distribute(next.entries, key, count);
      if (key === "quadrants") {
        if (next.zoomed_quadrant >= count) delete next.zoomed_quadrant;
        if (next.legend_offset) next.legend_offset.splice(count);
      }
      if (update(next, 0)) fields();
    }
  }
  section("Quadrants", "Changing the count spreads each ring’s technologies evenly across sectors. Zoom crops the preview to one sector.");
  resize("quadrants", 24);
  field("zoomed_quadrant", "Zoom to quadrant", "select", [["", "Full radar"]].concat(names(config.quadrants)));
  config.quadrants.forEach((q, i) => field(`quadrants.${i}.name`, "Quadrant " + (i + 1)));
  section("Rings", "Ring 0 is the center. Changing the count spreads each quadrant’s technologies evenly across rings. Enable descriptions in General to display the table.");
  resize("rings", 12);
  config.rings.forEach((r, i) => {
    field(`rings.${i}.name`, "Ring " + i);
    field(`rings.${i}.color`, "Marker color", "color");
    field(`rings.${i}.description`, "Description");
  });
  section("Legend & positioning", "Wider columns reduce wrapping. Line height controls wrapped text. Positions are relative to the center; positive values move right and down.");
  field("legend_column_width", "Column width", "number", [60, 300, 5]);
  field("legend_line_height", "Line height", "number", [8, 30, 1]);
  for (const key of ["title_offset", "footer_offset"]) {
    for (const axis of ["x", "y"]) field(key + "." + axis, key.split("_")[0] + " " + axis, "number");
  }
  config.quadrants.forEach((q, i) => {
    const manual = config.legend_offset && config.legend_offset[i];
    const label = element(group, "label", q.name + " · manual position ");
    const toggle = element(label, "input");
    toggle.type = "checkbox";
    toggle.checked = !!manual;
    element(group, "br");
    toggle.onchange = () => {
      const next = structuredClone(config);
      if (!next.legend_offset) next.legend_offset = [];
      next.legend_offset[i] = manual ? null : structuredClone(renderedOffsets[i] || {x: 450, y: 90});
      if (!next.legend_offset.some(Boolean)) delete next.legend_offset;
      if (update(next, 0)) fields();
    };
    if (manual) for (const axis of ["x", "y"]) field(`legend_offset.${i}.${axis}`, axis, "number");
  });
  section("Technologies", "Choose an entry to change its marker, location or link. Hover over a marker to find the corresponding legend label.");
  const picker = element(group, "select");
  picker.setAttribute("aria-label", "Technology");
  options(picker, config.entries.map((e, i) => [i, e.label]));
  picker.value = selected;
  picker.onchange = () => { selected = Number(picker.value); fields(); };
  element(group, "button", "Add").onclick = () => {
    const next = structuredClone(config);
    selected = next.entries.length;
    next.entries.push({label: "Technology " + (selected + 1), quadrant: 0, ring: 0, active: true, moved: 0});
    if (update(next, 0)) fields();
  };
  if (config.entries.length) {
    element(group, "button", "Remove").onclick = () => {
      const next = structuredClone(config);
      next.entries.splice(selected, 1);
      if (update(next, 0)) fields();
    };
    const prefix = `entries.${selected}.`;
    field(prefix + "label", "Name");
    field(prefix + "quadrant", "Quadrant", "select", names(config.quadrants));
    field(prefix + "ring", "Ring", "select", names(config.rings));
    field(prefix + "active", "Active", "checkbox");
    field(prefix + "moved", "Movement", "select", [[0,"● No change"],[1,"▲ Up"],[-1,"▼ Down"],[2,"★ New"]]);
    field(prefix + "link", "Technology link");
  }
  root.scrollTop = scroll;
}

function syncEditor() {
  const view = structuredClone(config);
  if ($("settings").checked && mode === "json") delete view.entries;
  if (mode === "changes") {
    for (const key of Object.keys(view)) if (pretty(view[key]) === pretty(baseline[key])) delete view[key];
    for (const key of Object.keys(baseline)) if (!(key in config)) view[key] = null;
  }
  $("editor").value = pretty(view);
}

function show(tab) {
  mode = tab;
  for (const id of ["controls", "json", "changes"]) $(id).setAttribute("aria-pressed", id === tab);
  $("fields").hidden = tab !== "controls";
  $("code").hidden = tab === "controls";
  $("status").hidden = tab !== "json";
  $("editor").readOnly = tab === "changes";
  $("settings").parentElement.hidden = $("format").hidden = tab === "changes";
  if (tab === "controls") fields();
  else syncEditor();
}

function load(value) {
  if (!update(value, 0)) return;
  baseline = structuredClone(value);
  selected = 0;
  show(mode);
}

function parse(text, importing) {
  try {
    const data = JSON.parse(text);
    check(data && typeof data === "object" && !Array.isArray(data), "Expected a configuration object.");
    const next = structuredClone(defaults);
    for (const key of Object.keys(data)) {
      if (key !== "__proto__") next[key] = data[key];
    }
    if (!importing && $("settings").checked) next.entries = config.entries;
    if (importing) load(next);
    else update(next, 300);
  } catch (error) {
    status(error.message, "error");
  }
}

for (const id of ["controls", "json", "changes"]) {
  $(id).onclick = () => {
    if (id === mode) return;
    if (!valid && mode === "json" && !confirm("Discard invalid edits and return to the last valid configuration?")) return;
    if (!valid) update(config, 0);
    show(id);
  };
}
$("editor").oninput = () => parse($("editor").value, false);
$("settings").onchange = $("format").onclick = syncEditor;
$("copy").onclick = () => {
  $("editor").select();
  navigator.clipboard.writeText($("editor").value).then(() => {
    $("copy").textContent = "Copied";
    setTimeout(() => { $("copy").textContent = "Copy"; }, 1200);
  }).catch(() => alert("Use your keyboard shortcut to copy the selected JSON."));
};
$("download").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([pretty(config)], { type: "application/json" }));
  link.download = "config.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
$("import").onclick = () => $("file").click();
$("file").onchange = () => {
  const file = $("file").files[0];
  if (file) file.text().then(text => parse(text, true));
  $("file").value = "";
};
$("preset").onchange = () => {
  if ($("preset").value === "example") return loadExample();
  const next = structuredClone(defaults);
  switch ($("preset").value) {
  case "Compact": next.scale = 0.7; break;
  case "High contrast":
    next.colors.grid = "#555555";
    next.rings.forEach((r, i) => { r.color = ["#005432","#0048ab","#754200","#9f1330"][i]; });
    break;
  case "Minimal": next.print_layout = false; next.width = next.height = 840; break;
  case "Zoomed": next.zoomed_quadrant = 2; next.print_layout = false; break;
  case "Long labels": next.entries.forEach(e => { e.label += " distributed processing toolkit"; }); break;
  }
  load(next);
};
$("reset").onclick = () => load(structuredClone(baseline));
$("zoom").onchange = fit;
$("expand").onclick = () => document.fullscreenElement ? document.exitFullscreen() : $("preview").requestFullscreen();
document.onfullscreenchange = () => { $("expand").textContent = document.fullscreenElement ? "Exit fullscreen" : "Fullscreen"; };
new ResizeObserver(fit).observe($("viewport"));
const selectedExample = radarExamples.get(new URLSearchParams(location.search).get("example"));
function loadExample() {
  const next = Object.assign(structuredClone(defaults), structuredClone(selectedExample.data));
  next.colors = Object.assign({}, defaults.colors, next.colors);
  load(next);
}
if (selectedExample) {
  $("preset").add(new Option(selectedExample.heading, "example", true, true));
  loadExample();
} else {
  load(config);
}
