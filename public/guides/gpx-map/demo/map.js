/* Draws the trail from index.html on a map. */
(function () {
  const $ = (id) => document.getElementById(id);

  /* Explains a problem in words instead of showing an empty page */
  function problem(title, help) {
    const box = document.createElement("div");
    box.className = "problem";
    box.setAttribute("role", "alert");
    box.innerHTML = "<strong></strong><p></p>";
    box.firstChild.textContent = title;
    box.lastChild.textContent = help;
    $("map").replaceWith(box);
  }

  if (typeof L === "undefined" || typeof Trail === "undefined")
    return problem("The map files are missing.", "On Windows, right-click the ZIP file you downloaded, choose Extract All, and open the map from the new folder. Keep all the files in the my-map folder together.");

  if (typeof settings === "undefined")
    return problem("Part 1 can’t be read.", "Open index.html in your text editor again. In Part 1, every line needs a quotation mark before and after your words, and a comma at the end. Don’t use quotation marks inside your own words.");

  $("name").textContent = document.title = settings.name || "Trail map";
  $("description").textContent = settings.description || "";

  const text = $("gpx").textContent.split("\n").filter((row) => !/^\s*(>>>>|<<<<)/.test(row)).join("\n");
  const points = Trail.read(text);
  if (!points || points.length < 2)
    return problem("Your trail can’t be read.", "Open index.html in your text editor again. In Part 2, the text between the two arrow lines must start with <?xml or <gpx and end with </gpx>. Delete what is there, copy your trail again and paste it.");

  $("facts").textContent = Trail.words(Trail.length(points));

  const map = (window.trailMap = L.map("map", { zoomSnap: 0.5 }));
  Trail.politeScroll(map);
  L.control.scale({ position: "topleft" }).addTo(map);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  const back = String(settings.background || "").trim().toLowerCase();
  if (back === "topo" || back === "osm") Backgrounds[back]().addTo(map);

  /* Says why the background is empty, instead of leaving the reader to guess */
  if (back === "topo" && !Backgrounds.inUS(points[0])) {
    const note = L.control({ position: "bottomleft" });
    note.onAdd = () => {
      const box = L.DomUtil.create("div", "note");
      box.textContent = "This background covers only the United States. For this trail, open index in your text editor and change “topo” to “osm” in Part 1.";
      return box;
    };
    note.addTo(map);
  }

  /* A pale line under the colored one keeps the trail readable on any background */
  const line = Trail.line(points), lines = Trail.lines(points);
  L.polyline(lines, { color: "#fff", weight: 9, opacity: 0.9, interactive: false }).addTo(map);
  const label = document.createElement("div");
  label.innerHTML = "<strong></strong><br><span></span>";
  label.children[0].textContent = settings.name || "Trail";
  label.children[2].textContent = $("facts").textContent;
  const trail = L.polyline(lines, { color: settings.color || "#b23c0c", weight: 5 }).bindPopup(label).addTo(map);

  /* Start and end, or one label if the trail is a loop. No labels if the file holds several trails. */
  const pin = (at, word) =>
    L.marker(at, { interactive: false, keyboard: false, icon: L.divIcon({ className: "end", html: word, iconSize: [word.length * 9 + 18, 28] }) }).addTo(map);
  if (points.some((p) => p.track !== points[0].track)) { /* several trails */ }
  else if (Trail.between(points[0], points[points.length - 1]) < 40) pin(line[0], "Start and end");
  else {
    pin(line[0], "Start");
    pin(line[line.length - 1], "End");
  }

  const fit = () => map.fitBounds(trail.getBounds(), { paddingTopLeft: [50, 68], paddingBottomRight: [36, map.getContainer().querySelector(".note") ? 180 : 64] });
  const Back = L.Control.extend({
    options: { position: "topright" },
    onAdd() {
      const bar = L.DomUtil.create("div", "leaflet-bar");
      const link = L.DomUtil.create("a", "back", bar);
      link.href = "#";
      link.role = "button";
      link.textContent = "Show whole trail";
      L.DomEvent.disableClickPropagation(bar);
      L.DomEvent.on(link, "click", (e) => { L.DomEvent.preventDefault(e); fit(); });
      return bar;
    }
  });
  new Back().addTo(map);
  fit();
})();
