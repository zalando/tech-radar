function updateDemoNavigation() {
  const target = document.getElementById(location.hash.slice(1));
  const current = target && target.closest("#demos") ? "#demos" : "#examples";
  d3.selectAll(".demo-nav a").attr("aria-current", function() {
    return this.hash === current ? "location" : null;
  });
}

updateDemoNavigation();
window.addEventListener("hashchange", updateDemoNavigation);

const exampleIds = Array.from(radarExamples.keys());
radarExamples.forEach(({section, heading, description, data}, id) => {
  const article = d3.select(section).append("article").attr("class", "card").attr("id", "card-" + id);
  const row = article.append("div").attr("class", "example-heading");
  row.append("h3").text(heading);
  const nav = row.append("div").attr("class", "example-navigation").attr("role", "navigation")
    .attr("aria-label", "Navigate from " + heading);
  const index = exampleIds.indexOf(id);
  function jump(label, icon, target) {
    const button = nav.append("button").attr("title", label).attr("aria-label", label)
      .text(icon).property("disabled", !target);
    if (target) button.on("click", () => {
      if (target === "top") window.scrollTo(0, 0);
      else document.getElementById(target).scrollIntoView();
      location.hash = target;
    });
  }
  jump("Previous example", "⬆️", index > 0 && "card-" + exampleIds[index - 1]);
  jump("Next example", "⬇️", index < exampleIds.length - 1 && "card-" + exampleIds[index + 1]);
  jump("Back to top", "🔝", "top");
  const intro = article.append("p").node();
  description.split("`").forEach((part, i) => {
    if (i % 2) d3.select(intro).append("code").text(part);
    else intro.append(part);
  });
  const toggle = article.append("button").text("Show config").node();
  article.append("a").attr("class", "apply").attr("href", "index.html?example=" + id)
    .text("Apply in playground");
  const panel = article.append("div").attr("class", "config-panel").attr("id", id + "-config").node();
  const copy = d3.select(panel).append("button").text("Copy").node();
  const code = d3.select(panel).append("pre").text(JSON.stringify(data, null, 2)).node();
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
  if (!svg.hasAttribute("viewBox")) {
    svg.setAttribute("viewBox", `0 0 ${svg.getAttribute("width")} ${svg.getAttribute("height")}`);
  }
  if (data.print_ring_descriptions_table) figure.node().append(document.querySelector("body > .radar-table"));
});
