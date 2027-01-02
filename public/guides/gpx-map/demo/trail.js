/* Shared by both pages: reads a GPX file and measures it. */
const Trail = {
  /* Turns GPX text into a list of points. Tracks first, planned routes if there are none.
     A recording can have several separate parts, for example after a pause. "part" is the number
     of the part a point belongs to, and "track" the number of the track. */
  read(text) {
    /* The first line, <?xml ... ?>, isn't needed. Without it, a second copy left behind when pasting does no harm. */
    const xml = new DOMParser().parseFromString(text.replace(/<\?xml[^>]*\?>/g, "").trim(), "text/xml");
    if (xml.querySelector("parsererror") || !xml.querySelector("gpx")) return null;
    const list = xml.querySelectorAll("trkpt").length ? "trkpt" : "rtept";
    const parts = [...xml.querySelectorAll(list === "trkpt" ? "trkseg" : "rte")];
    const tracks = [...xml.querySelectorAll(list === "trkpt" ? "trk" : "rte")];
    return [...xml.querySelectorAll(list)]
      .map((p) => ({
        part: parts.indexOf(p.parentNode),
        track: tracks.findIndex((t) => t.contains(p)),
        lat: parseFloat(p.getAttribute("lat")),
        lon: parseFloat(p.getAttribute("lon")),
        ele: p.querySelector("ele") ? parseFloat(p.querySelector("ele").textContent) : null,
        time: p.querySelector("time") ? Date.parse(p.querySelector("time").textContent) : null
      }))
      .filter((p) => Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180);
  },
  /* Distance between two points, in meters */
  between: (a, b) => L.latLng(a.lat, a.lon).distanceTo([b.lat, b.lon]),
  /* The separate parts, each with its own points. Nothing joins one part to the next. */
  parts: (points) => points.reduce((all, p, i) => {
    if (i && points[i - 1].part === p.part) all[all.length - 1].push(p);
    else all.push([p]);
    return all;
  }, []),
  /* The gaps between parts don't count */
  length: (points) => points.slice(1).reduce((sum, p, i) => sum + (p.part === points[i].part ? Trail.between(points[i], p) : 0), 0),
  words: (m) => `${(m / 1609.344).toFixed(2)} miles (${(m / 1000).toFixed(2)} km)`,
  /* Inside another web page, the scroll wheel moves the page until someone clicks the map */
  politeScroll(map) {
    if (window.self === window.top) return;
    map.scrollWheelZoom.disable();
    map.on("click", () => map.scrollWheelZoom.enable());
    map.on("mouseout", () => map.scrollWheelZoom.disable());
  },
  line: (points) => points.map((p) => [p.lat, p.lon]),
  /* One line for each part, for drawing */
  lines: (points) => Trail.parts(points).map(Trail.line)
};

/* The map pictures behind the trail */
const Backgrounds = {
  topo: () => L.tileLayer("https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}", {
    maxNativeZoom: 16,
    maxZoom: 19,
    attribution: 'Map services and data available from <a href="https://www.usgs.gov/programs/national-geospatial-program/national-map">U.S. Geological Survey, National Geospatial Program</a>'
  }),
  osm: () => {
    const layer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
    });
    /* OpenStreetMap wants to know who asks for its map pictures. A website says so by itself.
       A file on your computer can't, so there we send a name, as OpenStreetMap asks:
       https://wiki.openstreetmap.org/wiki/Referer */
    if (location.protocol === "file:")
      layer.createTile = function (at, done) {
        const img = document.createElement("img");
        img.alt = "";
        fetch(this.getTileUrl(at), { headers: { "X-Requested-With": "Kivanta Studio GPX map kit" } })
          .then((answer) => (answer.ok ? answer.blob() : Promise.reject(new Error("No map picture"))))
          .then((picture) => {
            img.onload = () => { URL.revokeObjectURL(img.src); done(null, img); };
            img.src = URL.createObjectURL(picture);
          })
          .catch((e) => done(e, img));
        return img;
      };
    return layer;
  },
  /* Is this place in or near the United States, where the "topo" background works? Rough boxes: south, north, west, east. */
  inUS: (p) => [
    [24, 50, -126, -66], [51, 72, -180, -129], [51, 54, 172, 180], [18, 23, -161, -154],
    [17, 19, -68, -64], [13, 21, 144, 147], [-15, -14, -171, -169]
  ].some(([s, n, w, e]) => p.lat > s && p.lat < n && p.lon > w && p.lon < e)
};
