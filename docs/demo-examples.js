// Render independent snapshots; the renderer adds simulation data to entries.
function renderDemo(section, heading, description, data) {
  const id = data.svg;
  const article = d3.select(section).append("article");
  article.append("h3").text(heading);
  const intro = article.append("p").node();
  description.split("`").forEach((part, i) => {
    if (i % 2) d3.select(intro).append("code").text(part);
    else intro.append(part);
  });
  const toggle = article.append("button").text("Show config").node();
  const panel = article.append("div").attr("class", "config-panel").attr("id", id + "-config").node();
  const copy = d3.select(panel).append("button").text("Copy").node();
  const ordered = Object.assign({}, data);
  for (const key of ["quadrants", "rings", "entries"]) {
    delete ordered[key];
    ordered[key] = data[key];
  }
  const code = d3.select(panel).append("pre").text(JSON.stringify(ordered, null, 2)).node();
  copy.onclick = () => {
    function selectCode() {
      window.getSelection().selectAllChildren(code);
      copy.textContent = "Selected — press Ctrl+C or ⌘C";
    }
    if (!navigator.clipboard) return selectCode();
    navigator.clipboard.writeText(code.textContent).then(() => {
      copy.textContent = "Copied";
      setTimeout(() => { copy.textContent = "Copy"; }, 1500);
    }, selectCode);
  };
  panel.hidden = true;
  toggle.setAttribute("aria-controls", panel.id);
  toggle.setAttribute("aria-expanded", "false");
  toggle.onclick = () => {
    panel.hidden = !panel.hidden;
    toggle.textContent = panel.hidden ? "Show config" : "Hide config";
    toggle.setAttribute("aria-expanded", String(!panel.hidden));
    copy.textContent = "Copy";
  };
  const figure = article.append("figure");
  const svg = figure.append("svg").attr("id", id).attr("aria-label", heading).node();
  radar_visualization(structuredClone(data));
  figure.style("max-width", svg.getAttribute("width") + "px");
  // Scale the complete canvas on small screens without replacing a zoomed viewBox.
  if (!svg.hasAttribute("viewBox")) {
    svg.setAttribute("viewBox", `0 0 ${svg.getAttribute("width")} ${svg.getAttribute("height")}`);
  }
  if (data.print_ring_descriptions_table) figure.node().append(document.querySelector("body > .radar-table"));
}

function example(id, heading, description, settings) {
  const data = Object.assign(demo_config("example-" + id, 4), settings);
  renderDemo("#examples", heading, description, data);
}

example("publication", "1. Four-quadrant label with title, date, and legend",
  "With `print_layout` enabled, numbered markers refer to the side legends. The `title` links to `repo_url` and the `date` appears below it. Enable `print_ring_descriptions_table` to display each ring’s `description` below the radar.", {
    title: "Engineering radar",
    repo_url: "https://github.com/zalando/tech-radar",
    date: "December 2026",
    print_ring_descriptions_table: true
  });

example("dimensions", "2. Resize the canvas and move the captions",
  "The `width` and `height` set a 1,600 × 1,100 canvas. A `scale` of 0.7 shrinks the drawing to 1,120 × 770 pixels. Here `title_offset` moves the title to the upper right and `footer_offset` moves the movement key to the lower left. From the radar center, positive `x` goes right and positive `y` goes down.", {
    title: "Platform review",
    width: 1600, height: 1100, scale: 0.7,
    title_offset: { x: 470, y: -460 },
    footer_offset: { x: -750, y: 490 }
  });

example("legends", "3. Give long technology names room",
  "Long names wrap at `legend_column_width` (190 pixels), with `legend_line_height` set to 15 pixels. Changing `font_family` to Verdana affects how much text fits. The `legend_offset` array positions the two left legends manually and leaves the right pair on automatic placement.", {
    width: 1820, height: 1100,
    font_family: "Verdana, sans-serif",
    legend_column_width: 190, legend_line_height: 15,
    legend_offset: [null, { x: -865, y: 85 }, { x: -865, y: -310 }],
    entries: demo_entries(4, 4).map(e => Object.assign(e, { label: e.label + " distributed processing toolkit" }))
  });

example("markers", "4. Explore interactive markers",
  "Turn off `print_layout` to hide the legends and show initials instead of numbers. Hover over an `active` marker to see its name. With `links_in_new_tabs` enabled, clicking it opens its `link` in a new tab. Compare `colors.grid` and `colors.background` with the publication example.", {
    width: 840, height: 840, print_layout: false, links_in_new_tabs: true,
    colors: { background: "#f0f7ff", grid: "#8aa9cc" },
    entries: demo_entries(4, 4).map(e => Object.assign(e, { link: "https://github.com/zalando/tech-radar" }))
  });

example("focus", "5. Focus on one quadrant",
  "Quadrant indices start at zero. Setting `zoomed_quadrant` to 2 frames the third sector at the top left. All four quadrants remain in the configuration. Remove `zoomed_quadrant` to see the whole dataset again.", {
    width: 720, height: 720, print_layout: false, zoomed_quadrant: 2
  });

[2, 3, 4, 5, 6, 7, 8, 10, 12, 20, 24].forEach(count => {
  const alignment = count % 4 === 0 ? "A boundary points straight up." : "A sector is centered at the top.";
  renderDemo("#demos", count + " quadrants",
    `Each sector spans ${Number((360 / count).toFixed(2))}°. ${alignment}`,
    demo_config("radar" + count, count));
});
