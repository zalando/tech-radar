// The MIT License (MIT)

// Copyright (c) 2017-2024 Zalando SE

// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:

// The above copyright notice and this permission notice shall be included in
// all copies or substantial portions of the Software.

// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
// THE SOFTWARE.


function radar_visualization(config) {

  config.svg_id = config.svg || config.svg_id || "radar";
  config.width = config.width || 1450;
  config.height = config.height || 1000;
  config.colors = ("colors" in config) ? config.colors : {
      background: "#fff",
      grid: '#dddde0',
      inactive: "#ddd"
    };
  config.print_layout = ("print_layout" in config) ? config.print_layout : true;
  config.links_in_new_tabs = ("links_in_new_tabs" in config) ? config.links_in_new_tabs : true;
  config.repo_url = config.repo_url || '#';
  config.print_ring_descriptions_table = ("print_ring_descriptions_table" in config) ? config.print_ring_descriptions_table : false;
  config.title_offset = config.title_offset || { x: -675, y: -420 };
  config.footer_offset = config.footer_offset || { x: -155, y: 450 };
  config.legend_column_width = config.legend_column_width || 140
  config.legend_line_height = config.legend_line_height || 10

  // custom random number generator, to make random sequence reproducible
  // source: https://stackoverflow.com/questions/521295
  var seed = 42;
  function random() {
    var x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
  }

  function random_between(min, max) {
    return min + random() * (max - min);
  }

  function normal_between(min, max) {
    return min + (random() + random()) * 0.5 * (max - min);
  }

  const numQuadrants = config.quadrants.length;
  const numRings = config.rings.length;

  // each quadrant spans an equal sector of the circle;
  // Bounds are multiples of PI; a sector crossing PI stays contiguous.
  // Rotate odd layouts by a quarter sector to center a sector at 12 o'clock.
  const rotationOffset = numQuadrants % 2 === 0
    ? 0
    : (numQuadrants % 4 === 1 ? 1 : -1) / (2 * numQuadrants);
  const quadrants = [];
  for (var i = 0; i < numQuadrants; i++) {
    var radial_min = rotationOffset + 2 * i / numQuadrants;
    var radial_max = rotationOffset + 2 * (i + 1) / numQuadrants;
    if (radial_min >= 1) {
      radial_min -= 2;
      radial_max -= 2;
    }
    quadrants.push({ radial_min: radial_min, radial_max: radial_max });
  }

  // ring radii evenly spaced up to the outer radius (400)
  const rings = [];
  for (var i = 0; i < numRings; i++) {
    rings.push({ radius: 40 + Math.round(360 / numRings * (i + 1)) });
  }
  const outerRadius = rings[numRings - 1].radius;

  // distribute quadrant legends on the left and right side of the radar,
  // ordered top to bottom by each quadrant's angular midpoint;
  // uses the partitioned entries to estimate legend block heights, so it
  // must be called after the entries have been segmented
  function default_legend_offset(segmented) {
    var right = [], left = [], center = [];
    for (var i = 0; i < numQuadrants; i++) {
      var angle = (quadrants[i].radial_min + quadrants[i].radial_max) / 2 * Math.PI;
      var q = { index: i, x: Math.cos(angle), y: Math.sin(angle) };
      if (q.x > 1e-9) {
        right.push(q);
      } else if (q.x < -1e-9) {
        left.push(q);
      } else {
        center.push(q); // quadrant points straight up or down
      }
    }
    // assign centered quadrants to the side with fewer legends
    center.forEach(function(q) {
      (right.length <= left.length ? right : left).push(q);
    });
    // rough height of a quadrant's legend block: ring headers plus entries
    // (allowing for some labels wrapping to a second line), per ring column
    function estimate_height(quadrant) {
      var columns = [];
      for (var ring = 0; ring < numRings; ring++) {
        var column = Math.floor(ring / 2);
        var entries = segmented[quadrant][ring].length;
        var height = 36 + Math.ceil(entries * 1.3) * config.legend_line_height;
        columns[column] = (columns[column] || 0) + height;
      }
      return Math.max.apply(null, columns);
    }
    var offsets = new Array(numQuadrants);
    [[right, 450], [left, -675]].forEach(function(side) {
      var list = side[0], x = side[1];
      list.sort(function(a, b) { return a.y - b.y; }); // top to bottom
      if (list.length <= 2) {
        list.forEach(function(q, position) {
          var y = list.length === 1 ? -110 : -310 + position * 400;
          offsets[q.index] = { x: x, y: y };
        });
      } else {
        // stack blocks from the top, leaving room for each block's content
        var y = -310;
        list.forEach(function(q) {
          offsets[q.index] = { x: x, y: Math.round(y) };
          y += estimate_height(q.index) + 60; // 60 = quadrant title + gap
        });
      }
    });
    return offsets;
  }

  function polar(cartesian) {
    var x = cartesian.x;
    var y = cartesian.y;
    return {
      t: Math.atan2(y, x),
      r: Math.sqrt(x * x + y * y)
    }
  }

  function cartesian(polar) {
    return {
      x: polar.r * Math.cos(polar.t),
      y: polar.r * Math.sin(polar.t)
    }
  }

  function bounded_interval(value, min, max) {
    var low = Math.min(min, max);
    var high = Math.max(min, max);
    return Math.min(Math.max(value, low), high);
  }

  // margin (in radians) keeping blips ~12px away from the quadrant's
  // bounding grid lines, capped so narrow sectors stay usable
  function angular_margin(t_min, t_max, r) {
    var margin = Math.asin(Math.min(1, 12 / Math.max(r, 12)));
    return Math.min(margin, 0.4 * (t_max - t_min) / 2);
  }

  function bounded_wedge(polar, t_min, t_max, r_min, r_max) {
    var r = bounded_interval(polar.r, r_min, r_max);
    var margin = angular_margin(t_min, t_max, r);
    // Use the equivalent atan2 angle nearest the sector midpoint.
    var midpoint = (t_min + t_max) / 2;
    var turn = 2 * Math.PI;
    var t = polar.t + turn * Math.round((midpoint - polar.t) / turn);
    return {
      t: bounded_interval(t, t_min + margin, t_max - margin),
      r: r
    }
  }

  function segment(quadrant, ring) {
    var polar_min = {
      t: quadrants[quadrant].radial_min * Math.PI,
      r: ring === 0 ? 30 : rings[ring - 1].radius
    };
    var polar_max = {
      t: quadrants[quadrant].radial_max * Math.PI,
      r: rings[ring].radius
    };
    function clip(d) {
      var p = bounded_wedge(polar(d), polar_min.t, polar_max.t, polar_min.r + 15, polar_max.r - 15);
      var c = cartesian(p);
      d.x = c.x; // adjust data too!
      d.y = c.y;
    }
    return {
      clipx: function(d) {
        clip(d);
        return d.x;
      },
      clipy: function(d) {
        clip(d); // idempotent after clipx
        return d.y;
      },
      random: function() {
        return cartesian({
          t: random_between(polar_min.t, polar_max.t),
          r: normal_between(polar_min.r, polar_max.r)
        });
      }
    }
  }

  // drop entries that reference a quadrant or ring that does not exist
  config.entries = config.entries.filter(function(entry) {
    var valid = entry.quadrant >= 0 && entry.quadrant < numQuadrants &&
      entry.ring >= 0 && entry.ring < numRings;
    if (!valid) {
      console.error("Entry '" + entry.label + "' has an invalid quadrant or ring index.");
    }
    return valid;
  });

  // position each entry randomly in its segment
  for (var i = 0; i < config.entries.length; i++) {
    var entry = config.entries[i];
    entry.segment = segment(entry.quadrant, entry.ring);
    var point = entry.segment.random();
    entry.x = point.x;
    entry.y = point.y;
    entry.color = entry.active || config.print_layout ?
      config.rings[entry.ring].color : config.colors.inactive;
  }

  // partition entries according to segments
  var segmented = new Array(numQuadrants);
  for (let quadrant = 0; quadrant < numQuadrants; quadrant++) {
    segmented[quadrant] = new Array(numRings);
    for (var ring = 0; ring < numRings; ring++) {
      segmented[quadrant][ring] = [];
    }
  }
  for (var i=0; i<config.entries.length; i++) {
    var entry = config.entries[i];
    segmented[entry.quadrant][entry.ring].push(entry);
  }

  var generated_legend_offset = default_legend_offset(segmented);
  config.legend_offset = config.legend_offset || generated_legend_offset;
  // fill in generated positions for quadrants missing from a custom legend_offset
  for (var i = 0; i < numQuadrants; i++) {
    config.legend_offset[i] = config.legend_offset[i] || generated_legend_offset[i];
  }

  // order quadrants by screen position of their angular midpoint:
  // top half before bottom half, each from left to right
  var quadrant_order = quadrants.map(function(q, index) {
    var angle = (q.radial_min + q.radial_max) / 2 * Math.PI;
    return { index: index, x: Math.cos(angle), y: Math.sin(angle) };
  }).sort(function(a, b) {
    return (a.y < -1e-9 ? 0 : 1) - (b.y < -1e-9 ? 0 : 1) || a.x - b.x;
  }).map(function(q) { return q.index; });

  // assign unique sequential id to each entry
  var id = 1;
  for (quadrant of quadrant_order) {
    for (var ring = 0; ring < numRings; ring++) {
      var entries = segmented[quadrant][ring];
      entries.sort(function(a,b) { return a.label.localeCompare(b.label); })
      for (var i=0; i<entries.length; i++) {
        entries[i].id = "" + id++;
      }
    }
  }

  function translate(x, y) {
    return "translate(" + x + "," + y + ")";
  }

  function viewbox(quadrant) {
    var t_min = quadrants[quadrant].radial_min * Math.PI;
    var t_max = quadrants[quadrant].radial_max * Math.PI;
    // bounding box of the quadrant's sector, enlarged by a 20px margin
    var xs = [0], ys = [0];
    var angles = [t_min, t_max];
    // include cardinal angles inside the sector, where cos/sin hit extremes
    for (var k = Math.ceil(t_min / (Math.PI / 2)); k * Math.PI / 2 < t_max; k++) {
      angles.push(k * Math.PI / 2);
    }
    angles.forEach(function(a) {
      xs.push(outerRadius * Math.cos(a));
      ys.push(outerRadius * Math.sin(a));
    });
    var x_min = Math.min.apply(null, xs) - 20, x_max = Math.max.apply(null, xs) + 20;
    var y_min = Math.min.apply(null, ys) - 20, y_max = Math.max.apply(null, ys) + 20;
    var side = Math.max(x_max - x_min, y_max - y_min);
    return [
      (x_min + x_max - side) / 2,
      (y_min + y_max - side) / 2,
      side,
      side
    ].join(" ");
  }

  // adjust with config.scale.
  config.scale = config.scale || 1;
  var scaled_width = config.width * config.scale;
  var scaled_height = config.height * config.scale;

  var svg = d3.select("svg#" + config.svg_id)
    .style("background-color", config.colors.background)
    .attr("width", scaled_width)
    .attr("height", scaled_height);

  // Preserve legacy IDs on the first radar and isolate subsequent instances.
  const idPrefix = document.getElementById("bubble") ? config.svg_id + "-" : "";
  var radar = svg.append("g");
  if ("zoomed_quadrant" in config) {
    svg.attr("viewBox", viewbox(config.zoomed_quadrant));
  } else {
    radar.attr("transform", translate(scaled_width / 2, scaled_height / 2).concat(`scale(${config.scale})`));
  }

  var grid = radar.append("g");

  // define default font-family
  config.font_family = config.font_family || "Arial, Helvetica";

  // draw grid lines along the quadrant boundaries;
  // with an even number of quadrants opposite boundaries share one line,
  // with an odd number each boundary is drawn as a ray from the center
  for (var i = 0; i < (numQuadrants % 2 === 0 ? numQuadrants / 2 : numQuadrants); i++) {
    var angle = quadrants[i].radial_min * Math.PI;
    var x = outerRadius * Math.cos(angle), y = outerRadius * Math.sin(angle);
    grid.append("line")
      .attr("x1", numQuadrants % 2 === 0 ? -x : 0).attr("y1", numQuadrants % 2 === 0 ? -y : 0)
      .attr("x2", x).attr("y2", y)
      .style("stroke", config.colors.grid)
      .style("stroke-width", 1);
  }

  // Background color for highlighted legend entries.
  // SOURCE: https://stackoverflow.com/a/31013492/2609980
  var defs = grid.append("defs");
  var filter = defs.append("filter")
    .attr("x", 0)
    .attr("y", 0)
    .attr("width", 1)
    .attr("height", 1)
    .attr("id", idPrefix + "solid");
  filter.append("feFlood")
    .attr("flood-color", "rgb(0, 0, 0, 0.8)");
  filter.append("feComposite")
    .attr("in", "SourceGraphic");

  // draw rings
  for (var i = 0; i < rings.length; i++) {
    grid.append("circle")
      .attr("cx", 0)
      .attr("cy", 0)
      .attr("r", rings[i].radius)
      .style("fill", "none")
      .style("stroke", config.colors.grid)
      .style("stroke-width", 1);
    if (config.print_layout) {
      grid.append("text")
        .text(config.rings[i].name)
        .attr("y", -rings[i].radius + 62)
        .attr("text-anchor", "middle")
        .style("fill", config.rings[i].color)
        .style("opacity", 0.35)
        .style("font-family", config.font_family)
        .style("font-size", "42px")
        .style("font-weight", "bold")
        .style("pointer-events", "none")
        .style("user-select", "none");
    }
  }

  function legend_transform(quadrant, ring, legendColumnWidth, index=null, previousHeight = null) {
    const dx = Math.floor(ring / 2) * legendColumnWidth;
    let dy = (index == null ? -16 : index * config.legend_line_height);

    if (ring % 2 === 1) {
      dy = dy + 36 + previousHeight;
    }

    return translate(
      config.legend_offset[quadrant].x + dx,
      config.legend_offset[quadrant].y + dy
    );
  }

  // draw title and legend (only in print layout)
  if (config.print_layout) {
    // title
    radar.append("a")
      .attr("href", config.repo_url)
      .attr("transform", translate(config.title_offset.x, config.title_offset.y))
      .append("text")
      .attr("class", "hover-underline")  // add class for hover effect
      .text(config.title)
      .style("font-family", config.font_family)
      .style("font-size", "30")
      .style("font-weight", "bold")

    // date
    radar
      .append("text")
      .attr("transform", translate(config.title_offset.x, config.title_offset.y + 20))
      .text(config.date || "")
      .style("font-family", config.font_family)
      .style("font-size", "14")
      .style("fill", "#999")

    if (config.show_footer !== false) {
      // footer
      radar.append("text")
        .attr("transform", translate(config.footer_offset.x, config.footer_offset.y))
        .text("▲ moved up     ▼ moved down     ★ new     ⬤ no change")
        .attr("xml:space", "preserve")
        .style("font-family", config.font_family)
        .style("font-size", "12px");
    }

    // legend
    const legend = radar.append("g");
    for (let quadrant = 0; quadrant < numQuadrants; quadrant++) {
      legend.append("text")
        .attr("transform", translate(
          config.legend_offset[quadrant].x,
          config.legend_offset[quadrant].y - 45
        ))
        .text(config.quadrants[quadrant].name)
        .style("font-family", config.font_family)
        .style("font-size", "18px")
        .style("font-weight", "bold");
      let previousLegendHeight = 0
      for (let ring = 0; ring < numRings; ring++) {
        if (ring % 2 === 0) {
          previousLegendHeight = 0
        }
        legend.append("text")
          .attr("transform", legend_transform(quadrant, ring, config.legend_column_width, null, previousLegendHeight))
          .text(config.rings[ring].name)
          .style("font-family", config.font_family)
          .style("font-size", "12px")
          .style("font-weight", "bold")
          .style("fill", config.rings[ring].color);
        legend.selectAll(".legend" + quadrant + ring)
          .data(segmented[quadrant][ring])
          .enter()
            .append("a")
              .attr("href", function (d, i) {
                 return d.link ? d.link : "#"; // stay on same page if no link was provided
              })
              // Add a target if (and only if) there is a link and we want new tabs
              .attr("target", function (d, i) {
                 return (d.link && config.links_in_new_tabs) ? "_blank" : null;
              })
            .append("text")
              .attr("transform", function(d, i) { return legend_transform(quadrant, ring, config.legend_column_width, i, previousLegendHeight); })
              .attr("class", "legend" + quadrant + ring)
              .attr("id", function(d) { return idPrefix + "legendItem" + d.id; })
              .text(function(d) { return d.id + ". " + d.label; })
              .style("font-family", config.font_family)
              .style("font-size", "11px")
              .on("mouseover", function(event, d) { showBubble(d); highlightLegendItem(d); })
              .on("mouseout", function(event, d) { hideBubble(d); unhighlightLegendItem(d); })
              .call(wrap_text)
              .each(function() {
                previousLegendHeight += d3.select(this).node().getBBox().height;
              });
      }
    }
  }

  function wrap_text(text) {
    let heightForNextElement = 0;

    text.each(function() {
      const textElement = d3.select(this);
      const words = textElement.text().split(" ");
      let line = [];

      // Use '|' at the end of the string so that spaces are not trimmed during rendering.
      const number = `${textElement.text().split(".")[0]}. |`;
      const legendNumberText = textElement.append("tspan").text(number);
      const legendBar = textElement.append("tspan").text('|');
      const numberWidth = legendNumberText.node().getComputedTextLength() - legendBar.node().getComputedTextLength();

      textElement.text(null);

      let tspan = textElement
          .append("tspan")
          .attr("x", 0)
          .attr("y", heightForNextElement)
          .attr("dy", 0);

      for (let position = 0; position < words.length; position++) {
        line.push(words[position]);
        tspan.text(line.join(" "));

        // Avoid wrap for first line (position !== 1) to not end up in a situation where the long text without
        // whitespace is wrapped (causing the first line near the legend number to be blank).
        if (tspan.node().getComputedTextLength() > config.legend_column_width && position !== 1) {
          line.pop();
          tspan.text(line.join(" "));
          line = [words[position]];

          tspan = textElement.append("tspan")
              .attr("x", numberWidth)
              .attr("dy", config.legend_line_height)
              .text(words[position]);
        }
      }

      const textBoundingBox = textElement.node().getBBox();
      heightForNextElement = textBoundingBox.y + textBoundingBox.height;
    });
  }

  // layer for entries
  var rink = radar.append("g")
    .attr("id", idPrefix + "rink");

  // rollover bubble (on top of everything else)
  var bubble = radar.append("g")
    .attr("id", idPrefix + "bubble")
    .attr("x", 0)
    .attr("y", 0)
    .style("opacity", 0)
    .style("pointer-events", "none")
    .style("user-select", "none");
  bubble.append("rect")
    .attr("rx", 4)
    .attr("ry", 4)
    .style("fill", "#333");
  bubble.append("text")
    .style("font-family", config.font_family)
    .style("font-size", "10px")
    .style("fill", "#fff");
  bubble.append("path")
    .attr("d", "M 0,0 10,0 5,8 z")
    .style("fill", "#333");

  function showBubble(d) {
    if (d.active || config.print_layout) {
      var tooltip = bubble.select("text")
        .text(d.label);
      var bbox = tooltip.node().getBBox();
      bubble
        .attr("transform", translate(d.x - bbox.width / 2, d.y - 16))
        .style("opacity", 0.8);
      bubble.select("rect")
        .attr("x", -5)
        .attr("y", -bbox.height)
        .attr("width", bbox.width + 10)
        .attr("height", bbox.height + 4);
      bubble.select("path")
        .attr("transform", translate(bbox.width / 2 - 5, 3));
    }
  }

  function hideBubble(d) {
    bubble
      .attr("transform", translate(0,0))
      .style("opacity", 0);
  }

  function highlightLegendItem(d) {
    svg.select("#" + idPrefix + "legendItem" + d.id)
      .attr("filter", "url(#" + idPrefix + "solid)")
      .attr("fill", "white");
  }

  function unhighlightLegendItem(d) {
    svg.select("#" + idPrefix + "legendItem" + d.id)
      .attr("filter", null)
      .attr("fill", null);
  }

  // draw blips on radar
  var blips = rink.selectAll(".blip")
    .data(config.entries)
    .enter()
      .append("g")
        .attr("class", "blip")
        .attr("transform", function(d, i) { return legend_transform(d.quadrant, d.ring, config.legend_column_width, i); })
        .on("mouseover", function(event, d) { showBubble(d); highlightLegendItem(d); })
        .on("mouseout", function(event, d) { hideBubble(d); unhighlightLegendItem(d); });

  // configure each blip
  blips.each(function(d) {
    var blip = d3.select(this);

    // blip link
    if (d.active && Object.prototype.hasOwnProperty.call(d, "link") && d.link) {
      blip = blip.append("a")
        .attr("xlink:href", d.link);

      if (config.links_in_new_tabs) {
        blip.attr("target", "_blank");
      }
    }

    // blip shape
    if (d.moved == 1) {
      blip.append("path")
        .attr("d", "M -11,5 11,5 0,-13 z") // triangle pointing up
        .style("fill", d.color);
    } else if (d.moved == -1) {
      blip.append("path")
        .attr("d", "M -11,-5 11,-5 0,13 z") // triangle pointing down
        .style("fill", d.color);
    } else if (d.moved == 2) {
      blip.append("path")
        .attr("d", d3.symbol().type(d3.symbolStar).size(200))
        .style("fill", d.color);
    } else {
      blip.append("circle")
        .attr("r", 9)
        .attr("fill", d.color);
    }

    // blip text
    if (d.active || config.print_layout) {
      var blip_text = config.print_layout ? d.id : d.label.match(/[a-z]/i);
      blip.append("text")
        .text(blip_text)
        .attr("y", 3)
        .attr("text-anchor", "middle")
        .style("fill", "#fff")
        .style("font-family", config.font_family)
        .style("font-size", function(d) { return blip_text.length > 2 ? "8px" : "9px"; })
        .style("pointer-events", "none")
        .style("user-select", "none");
    }
  });

  // make sure that blips stay inside their segment
  function ticked() {
    blips.attr("transform", function(d) {
      return translate(d.segment.clipx(d), d.segment.clipy(d));
    })
  }

  // distribute blips, while avoiding collisions
  var simulation = d3.forceSimulation()
    .nodes(config.entries)
    .velocityDecay(0.19) // magic number (found by experimentation)
    .force("collision", d3.forceCollide().radius(12).strength(0.85))
    .on("tick", ticked);

  function ringDescriptionsTable() {
    var table = d3.select("body").append("table")
      .attr("class", "radar-table")
      .style("border-collapse", "collapse")
      .style("position", "relative")
      .style("top", "-70px")  // Adjust this value to move the table closer vertically
      .style("margin-left", "50px")
      .style("margin-right", "50px")
      .style("font-family", config.font_family)
      .style("font-size", "13px")
      .style("text-align", "left");

    var thead = table.append("thead");
    var tbody = table.append("tbody");

    // define fixed width for each column
    var columnWidth = `${100 / config.rings.length}%`;

    // create table header row with ring names
    var headerRow = thead.append("tr")
      .style("border", "1px solid #ddd");

    headerRow.selectAll("th")
      .data(config.rings)
      .enter()
      .append("th")
      .style("padding", "8px")
      .style("border", "1px solid #ddd")
      .style("background-color", d => d.color)
      .style("color", "#fff")
      .style("width", columnWidth)
      .text(d => d.name);

    // create table body row with descriptions
    var descriptionRow = tbody.append("tr")
      .style("border", "1px solid #ddd");

    descriptionRow.selectAll("td")
      .data(config.rings)
      .enter()
      .append("td")
      .style("padding", "8px")
      .style("border", "1px solid #ddd")
      .style("width", columnWidth)
      .text(d => d.description);
  }

  if (config.print_ring_descriptions_table) {
    ringDescriptionsTable();
  }
  return simulation;
}
