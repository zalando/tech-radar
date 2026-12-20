// Shared example configurations for the gallery and playground.
const radarExamples = new Map();

function demo_entries(numQuadrants, numRings) {
  const entries = [];
  const labels = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta", "Eta", "Theta"];
  for (let q = 0; q < numQuadrants; q++) {
    for (let r = 0; r < numRings; r++) {
      const count = 2 + ((q + r) % 3);
      for (let i = 0; i < count; i++) {
        entries.push({
          quadrant: q, ring: r,
          label: `${labels[(q + r + i) % labels.length]} ${numQuadrants}.${r}.${entries.length + 1}`,
          active: true, moved: (q + r + i) % 4 - 1
        });
      }
    }
  }
  return entries;
}

function demo_config(svg, count, settings) {
  return Object.assign({
    svg, title: count + "-Quadrant Demo Radar", date: "demo",
    print_layout: true, print_ring_descriptions_table: false
  }, settings, {
    quadrants: Array.from({length: count}, (_, i) => ({name: "QUADRANT " + (i + 1)})),
    rings: [
      { name: "ADOPT", color: "#5ba300", description: "Technologies we have high confidence in." },
      { name: "TRIAL", color: "#009eb0", description: "Technologies worth pursuing; we have seen them work." },
      { name: "ASSESS", color: "#c7ba00", description: "Technologies worth exploring to understand their potential." },
      { name: "HOLD", color: "#e09b96", description: "Technologies to avoid for new projects." }
    ],
    entries: demo_entries(count, 4)
  });
}

function example(id, heading, description, settings, customizeEntry) {
  const data = demo_config("example-" + id, 4, settings);
  if (customizeEntry) data.entries.forEach(customizeEntry);
  radarExamples.set(data.svg, {section: "#examples", heading, description, data});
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
    legend_offset: [null, { x: -865, y: 85 }, { x: -865, y: -310 }]
  }, e => { e.label += " distributed processing toolkit"; });

example("markers", "4. Explore interactive markers",
  "Turn off `print_layout` to hide the legends and show initials instead of numbers. Hover over an `active` marker to see its name. With `links_in_new_tabs` enabled, clicking it opens its `link` in a new tab. Compare `colors.grid` and `colors.background` with the publication example.", {
    width: 840, height: 840, print_layout: false, links_in_new_tabs: true,
    colors: { background: "#f0f7ff", grid: "#8aa9cc" }
  }, e => { e.link = "https://github.com/zalando/tech-radar"; });

example("focus", "5. Focus on one quadrant",
  "Quadrant indices start at zero. Setting `zoomed_quadrant` to 2 frames the third sector at the top left. All four quadrants remain in the configuration. Remove `zoomed_quadrant` to see the whole dataset again.", {
    width: 720, height: 720, print_layout: false, zoomed_quadrant: 2
  });

[2, 3, 4, 5, 6, 7, 8, 10, 12, 20, 24].forEach(count => {
  const alignment = count % 4 === 0 ? "A boundary points straight up." : "A sector is centered at the top.";
  const data = demo_config("radar" + count, count);
  radarExamples.set(data.svg, {
    section: "#demos", heading: count + " quadrants", data,
    description: `Each sector spans ${Number((360 / count).toFixed(2))}°. ${alignment}`
  });
});
