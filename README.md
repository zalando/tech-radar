# Motivation

At [Zalando](http://zalando.de), we maintain a [public Tech
Radar](http://opensource.zalando.com/tech-radar/) to help our engineering teams
align on technology choices. It is based on the [pioneering work
by ThoughtWorks](https://www.thoughtworks.com/radar).

This repository contains the code to generate the visualization:
[`radar.js`](/docs/radar.js) (based on [d3.js v7](https://d3js.org)).
Feel free to use and adapt it for your own purposes.

> [!NOTE]
> Since v0.12, we're using d3.js v7. See [related PR](https://github.com/zalando/tech-radar/pull/197/files)
> if you need to apply changes in your fork.

## Demos

Try the interactive demos:

- [Configuration playground](https://opensource.zalando.com/tech-radar/demo/) — edit settings or JSON, preview changes live, and download your configuration.
- [Configuration examples](https://opensource.zalando.com/tech-radar/demo/examples.html#examples) — explore different configuration examples, incl. those with less and more than four quadrants. Select **Show config** to inspect and copy the JSON for any radar or **Apply in playground** to use the configuration as baseline for further edits.

## Usage

1. include `d3.js` and `radar.js`:

```html
<script src="https://d3js.org/d3.v7.min.js"></script>
<script src="https://zalando.github.io/tech-radar/release/radar-0.12.js"></script>
```

2. insert an empty `svg` tag:

```html
<svg id="radar"></svg>
```

3. configure the radar visualization:

```js
radar_visualization({
  repo_url: "https://github.com/zalando/tech-radar",
  svg: "radar",
  width: 1450,
  height: 1000,
  scale: 1.0,
  colors: {
    background: "#fff",
    grid: "#bbb",
    inactive: "#ddd"
  },
  // Some font families might lead to font size issues
  // Arial, Helvetica, or Source Sans Pro seem to work well though
  font_family: "Arial, Helvetica",
  title: "My Radar",
  quadrants: [
    { name: "Bottom Right" },
    { name: "Bottom Left" },
    { name: "Top Left" },
    { name: "Top Right" }
  ],
  rings: [
    { name: "INNER",  color: "#5ba300" },
    { name: "SECOND", color: "#009eb0" },
    { name: "THIRD",  color: "#c7ba00" },
    { name: "OUTER",  color: "#e09b96" }
  ],
  print_layout: true,
  links_in_new_tabs: true,
  entries: [
   {
      label: "Some Entry",
      quadrant: 3,          // 0..N-1 (counting clockwise, starting from bottom right)
      ring: 2,              // 0..M-1 (starting from inside)
      moved: -1             // -1 = moved out (triangle pointing down)
                            //  0 = not moved (circle)
                            //  1 = moved in  (triangle pointing up)
                            //  2 = new       (star)
   },
    // ...
  ]
});
```

Entries are positioned automatically so that they don't overlap. The "scale" parameter can help
in adjusting the size of the radar.

The number of quadrants and rings is derived from the `quadrants` and `rings` arrays &mdash;
you can use 4, 6, 8 or any other count. Each quadrant spans an equal sector of the circle and
each ring an equal share of the radius. Legend positions are generated automatically, but can
still be overridden per quadrant via `legend_offset` (one `{x, y}` entry per quadrant).

As a working example, you can check out `docs/index.html` &mdash; the source of our [public Tech
Radar](http://opensource.zalando.com/tech-radar/).

See also our [Configuration playground](https://opensource.zalando.com/tech-radar/demo/) and 
[Configuration examples](https://opensource.zalando.com/tech-radar/demo/examples.html#examples).

## Configuration reference

Pass a configuration object to `radar_visualization(config)`. The tables below describe
the current [renderer](docs/radar.js). Examples show values, not necessarily defaults.
Names such as `rings[].color` refer to a property on each object in an array.

Entries is recommended to be populated from a separate file, see
[docs/index.html#L21-L46](https://github.com/zalando/tech-radar/blob/master/docs/index.html#L21-L46) for an example.

### Radar structure

Provide `quadrants`, `rings` and `entries`. Each entry uses zero-based indices into
the first two arrays. For example, `quadrant: 1` and `ring: 0` place a technology in
the second sector and the innermost ring.

| Name | Purpose | Example |
| --- | --- | --- |
| `quadrants` | Defines radar sections in clockwise order. | `[{"name":"Tools"},{"name":"Platforms"}]` |
| `quadrants[].name` | Set the heading above a quadrant's legend. | `"Tools"` |
| `rings` | Defines the rings from the center outward. | `[{"name":"ADOPT","color":"#5ba300"}]` |
| `rings[].name` | Ring's label on the radar and in the legend. | `"ADOPT"` |
| `rings[].color` | Color for the ring label, legend heading and technology markers. | `"#5ba300"` |
| `rings[].description` | Description shown optional ring descriptions table (see `print_ring_descriptions_table`). | `"Recommended for production."` |
| `entries` | Lists the technologies to display on the radar. | `[{"label":"D3","quadrant":1,"ring":0,"active":true,"moved":0}]` |

### Technology entries

| Name | Purpose | Example |
| --- | --- | --- |
| `entries[].label` | Name the technology in the legend and tooltip. | `"D3"` |
| `entries[].quadrant` | Select a sector by its index in `quadrants`. | `1` |
| `entries[].ring` | Select a ring by its index in `rings`. | `0` |
| `entries[].active` | Enable the marker link. Outside print layout, active markers also show their initial, ring color and tooltip. | `true` |
| `entries[].link` | Set the destination for the legend entry and active marker. | `"https://d3js.org/"` |
| `entries[].moved` | Choose a marker: `1` moved inward ▲, `-1` moved outward ▼, `0` unchanged ●, `2` new ★. | `2` |
| `links_in_new_tabs` | Open technology links in new tabs instead of the current tab. Defaults to `true`. | `true` |

### Display and appearance

| Name | Purpose | Example |
| --- | --- | --- |
| `svg` | Select the target SVG by its HTML ID, without `#`. Takes precedence over `svg_id`. Defaults to `"radar"` if neither is supplied. | `"radar"` |
| `svg_id` | Select the target SVG when `svg` is omitted. Defaults to `"radar"`. Use `svg` with release 0.12. | `"radar"` |
| `title` | Display a heading above the radar. | `"Engineering Radar"` |
| `date` | Display a date or edition below the title. | `"May 2026"` |
| `repo_url` | Set the destination of the title link. Defaults to `"#"`. | `"https://github.com/zalando/tech-radar"` |
| `print_layout` | Show the title, date, legends, ring labels, movement key and numbered markers. Set to `false` for a simplified radar. Defaults to `true`. | `true` |
| `print_ring_descriptions_table` | Adds a table below the radar using `rings[].description`. Defaults to `false`. | `false` |
| `width` | Sets the canvas width in pixels before scaling. Defaults to `1450`. | `1450` |
| `height` | Sets the canvas height in pixels before scaling. Defaults to `1000`. | `1000` |
| `scale` | Multiplies both canvas dimensions and the drawing size. Defaults to `1`. | `1` |
| `zoomed_quadrant` | Frame one quadrant by its zero-based index. Omit this property to show the full radar. | `2` |
| `font_family` | Set the font and fallbacks. Font metrics affect legend wrapping. Defaults to `"Arial, Helvetica"`. | `"Arial, sans-serif"` |
| `colors` | Replace the default palette. The defaults below apply only when `colors` is omitted. Supply all three colors when customizing it. | `{"background":"#fff","grid":"#bbb","inactive":"#ddd"}` |
| `colors.background` | Set the SVG background color. Defaults to `"#fff"`. | `"#fff"` |
| `colors.grid` | Color for the radar circles and quadrant boundaries. Defaults to `"#dddde0"`. | `"#bbb"` |
| `colors.inactive` | Color for inactive markers when `print_layout` is `false`. Defaults to `"#ddd"`. | `"#ddd"` |

### Legend and positioning

Offsets are measured in pixels from the radar center before scaling.
Positive `x` moves right and positive `y` moves down.

| Name | Purpose | Example |
| --- | --- | --- |
| `title_offset` | Position the title and date together. Defaults to `{"x": -675, "y": -420}`. | `{"x": -675, "y": -420}` |
| `footer_offset` | Position the movement key. Defaults to `{"x": -155, "y": 450}`. | `{"x": -155, "y": 450}` |
| `legend_offset` | Override positions by quadrant index. Defaults to automatic placement. Use `null` or omit trailing positions to keep it for individual quadrants. | `[null, {"x": -675, "y": 90}]` |
| `legend_column_width` | Set the spacing between legend columns and the width at which names wrap. Defaults to `140` pixels. | `140` |
| `legend_line_height` | Set the vertical distance between wrapped lines. Defaults to `10` pixels. | `15` |

## Deployment

Tech Radar is a static page, so it can be deployed using any hosting provider of your choice offering static page hosting.

## Local Development

1. install dependencies with yarn (or npm):

```
yarn 
```

2. start local dev server:

```
yarn start
```

3. your default browser should automatically open and show the url
 
```
http://localhost:3000/
```

## License

```
The MIT License (MIT)

Copyright (c) 2017-2026 Zalando SE

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```
