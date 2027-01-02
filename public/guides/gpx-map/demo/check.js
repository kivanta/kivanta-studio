/* Finds suspicious points, shows the trail before and after, and saves the corrected trail. */
(function () {
  const $ = (id) => document.getElementById(id);
  if (typeof L === "undefined" || typeof Trail === "undefined") return;
  $("missing").hidden = true;

  const RED = "#b23c0c", GREEN = "#1f3a2e";
  const feet = (m) => Math.round(m * 3.28084);
  const far = (m) => (m > 800 ? `${(m / 1609.344).toFixed(1)} miles` : `${feet(m)} feet`);
  let points = [], suspects = [], clicked = new Set(), fileName = "my-trail";

  /* THE RULE: a point is suspicious if the line jumps far away and then comes straight back.
     "Far" is at least 30 meters and five times the usual distance between points.
     A real bend passes this test, because its points are close together.
     This is a hint, not proof: only someone who knows the trail can be sure.
     Each separate part of a recording is checked on its own. */
  function findSuspicious(all) {
    let start = 0;
    return Trail.parts(all).flatMap((part) => {
      const found = checkPart(part).map((s) => ({ ...s, first: s.first + start, last: s.last + start }));
      start += part.length;
      return found;
    });
  }
  function checkPart(list) {
    const steps = list.slice(1).map((p, i) => Trail.between(list[i], p));
    const usual = [...steps].sort((a, b) => a - b)[Math.floor(steps.length / 2)] || 0;
    const limit = Math.max(30, 5 * usual);
    const found = [];
    for (let i = 1; i < list.length - 1; i++) {
      if (steps[i - 1] < limit) continue;
      for (let size = 1; size <= 5 && i + size < list.length; size++) {
        const out = steps[i - 1], back = steps[i + size - 1];
        const gap = Trail.between(list[i - 1], list[i + size]);
        if (back >= limit && gap < Math.min(out, back) / 2) {
          const seconds = (list[i].time - list[i - 1].time) / 1000;
          found.push({ first: i, last: i + size - 1, out, mph: list[i].time && list[i - 1].time && seconds > 0 ? (out / seconds) * 2.23694 : null, remove: true });
          i += size;
          break;
        }
      }
    }
    return found;
  }

  function kept() {
    const gone = new Set(clicked);
    suspects.forEach((s) => { if (s.remove) for (let i = s.first; i <= s.last; i++) gone.add(i); });
    let list = points.map((p, i) => ({ ...p, i })).filter((p) => !gone.has(p.i));
    const cut = (from, meters) => {
      let walked = 0, n = 0;
      while (n < from.length - 2 && walked < meters) walked += Trail.length([from[n], from[++n]]);
      return meters > 0 ? from.slice(n) : from;
    };
    list = cut(list, $("cutStart").value / 3.28084);
    return cut(list.reverse(), $("cutEnd").value / 3.28084).reverse();
  }

  function newMap(id) {
    const map = L.map(id, { zoomSnap: 0.5, preferCanvas: true });
    Trail.politeScroll(map);
    L.control.scale({ position: "topright" }).addTo(map);
    map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    return { map, layer: L.layerGroup().addTo(map) };
  }

  /* The USGS background covers the United States. Elsewhere, OpenStreetMap is used. */
  function setBackground(view) {
    const name = Backgrounds.inUS(points[0]) ? "topo" : "osm";
    if (view.name === name) return;
    if (view.back) view.back.remove();
    view.name = name;
    view.back = Backgrounds[name]().addTo(view.map);
  }
  let before, after;

  function draw() {
    const now = kept();
    before.layer.clearLayers();
    after.layer.clearLayers();
    let from = 0;
    suspects.concat({ first: points.length }).forEach((s) => {
      L.polyline(Trail.lines(points.slice(from, s.first)), { color: GREEN, weight: 4, interactive: false }).addTo(before.layer);
      from = s.last + 1;
    });
    suspects.forEach((s, n) => {
      L.polyline(Trail.line(points.slice(s.first - 1, s.last + 2)), { color: RED, weight: 4, dashArray: "8 6", interactive: false }).addTo(before.layer);
      const p = points[s.first];
      L.marker([p.lat, p.lon], { interactive: false, keyboard: false, icon: L.divIcon({ className: "number", html: n + 1, iconSize: [30, 30] }) }).addTo(before.layer);
    });
    L.polyline(Trail.lines(now), { color: GREEN, weight: 4, interactive: false }).addTo(after.layer);
    /* Single points appear once you zoom in */
    if (after.map.getZoom() >= 17) now.forEach((p) => {
      L.circleMarker([p.lat, p.lon], { radius: 5, color: GREEN, weight: 1.5, fillColor: "#fff", fillOpacity: 1 })
        .on("click", () => {
          const box = document.createElement("div");
          box.append(`${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}`, document.createElement("br"));
          const button = document.createElement("button");
          button.textContent = "Remove this point";
          button.onclick = () => { clicked.add(p.i); after.map.closePopup(); draw(); };
          box.append(button);
          L.popup().setLatLng([p.lat, p.lon]).setContent(box).openOn(after.map);
        })
        .addTo(after.layer);
    });
    $("rawLength").textContent = Trail.words(Trail.length(points));
    $("cleanLength").textContent = Trail.words(Trail.length(now));
    $("restore").hidden = !clicked.size;
    $("done").textContent = "";
    return now;
  }

  function show(text, name) {
    const list = Trail.read(text);
    $("work").hidden = true;
    if (!list) return ($("message").textContent = "This doesn’t look like a GPX file. The name should end in .gpx. In your GPS app, look for Export or Share, then GPX.");
    if (list.length < 3) return ($("message").textContent = "This GPX file has no recorded trail in it. It may only hold single places. Export the track itself from your GPS app.");
    points = list;
    clicked = new Set();
    $("cutStart").value = $("cutEnd").value = 0;
    fileName = name.replace(/\.gpx$/i, "");
    suspects = findSuspicious(points);
    const parts = Trail.parts(points).length;
    $("message").textContent = `Opened ${name}: ${points.length.toLocaleString("en-US")} points.` + (parts > 1 ? ` The recording has ${parts} separate parts, for example because it was paused. They stay separate: no line joins them, and the gaps don’t count in the length.` : "");
    $("verdict").textContent = suspects.length
      ? `${suspects.length === 1 ? "One place looks" : `${suspects.length} places look`} suspicious. That doesn’t prove the points are wrong. They are left out for now: compare the two maps, then decide. Uncheck a box to keep those points.`
      : "No sudden jumps found. Still look at the line on the map: this check can’t see small or slow errors, or a straight line where the recording was interrupted.";
    $("list").replaceChildren(...suspects.map((s, n) => {
      const item = document.createElement("li"), label = document.createElement("label"), box = document.createElement("input"), zoom = document.createElement("button");
      const count = s.last - s.first + 1;
      box.type = "checkbox";
      box.checked = true;
      box.onchange = () => { s.remove = box.checked; draw(); };
      label.append(box, `Leave out place ${n + 1}: ${count === 1 ? "one point" : `${count} points in a row`}`);
      const why = document.createElement("span");
      why.textContent = `The line jumps ${far(s.out)} away and comes straight back.` + (s.mph > 15 ? ` By the file’s own clock, that is about ${Math.round(s.mph).toLocaleString("en-US")} miles an hour.` : "");
      zoom.type = "button";
      zoom.textContent = `Show place ${n + 1} on both maps`;
      zoom.onclick = () => {
        const area = L.latLngBounds(Trail.line(points.slice(s.first - 1, s.last + 2))).pad(0.4);
        before.map.fitBounds(area);
        after.map.fitBounds(area);
        $("raw").scrollIntoView({ block: "center" });
      };
      item.append(label, why, zoom);
      return item;
    }));
    $("work").hidden = false;
    if (!before) { before = newMap("raw"); after = newMap("clean"); after.map.on("zoomend", draw); }
    setBackground(before);
    setBackground(after);
    before.map.invalidateSize();
    after.map.invalidateSize();
    before.map.fitBounds(L.latLngBounds(Trail.line(points)), { paddingTopLeft: [50, 24], paddingBottomRight: [24, 54], animate: false });
    after.map.fitBounds(L.latLngBounds(Trail.line(kept())), { paddingTopLeft: [50, 24], paddingBottomRight: [24, 54], animate: false });
    draw();
  }

  /* A new, small GPX file: position and height only */
  function cleanFile() {
    const row = (p) => {
      const place = `<trkpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}"`;
      return p.ele === null || isNaN(p.ele) ? `      ${place}/>` : `      ${place}><ele>${p.ele.toFixed(1)}</ele></trkpt>`;
    };
    /* Every part and every track stays separate. A part with a single point can't make a line. */
    const parts = Trail.parts(kept()).filter((part) => part.length > 1);
    const body = parts.map((part, i) =>
      (i && parts[i - 1][0].track === part[0].track ? "" : `${i ? "  </trk>\n" : ""}  <trk>\n`) + `    <trkseg>\n${part.map(row).join("\n")}\n    </trkseg>\n`).join("");
    return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Kivanta Studio GPX map kit" xmlns="http://www.topografix.com/GPX/1/1">\n${body}  </trk>\n</gpx>\n`;
  }

  $("file").onchange = async (e) => { if (e.target.files[0]) show(await e.target.files[0].text(), e.target.files[0].name); };
  $("cutStart").oninput = $("cutEnd").oninput = () => draw();
  $("restore").onclick = () => { clicked.clear(); draw(); };
  const nothing = () => {
    const none = !Trail.parts(kept()).some((part) => part.length > 1);
    if (none) $("done").textContent = "There is no trail left to save. Cut off less in step 4.";
    return none;
  };
  $("save").onclick = () => {
    if (nothing()) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([cleanFile()], { type: "application/gpx+xml" }));
    link.download = `${fileName}-corrected.gpx`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    $("done").textContent = `Saved as ${link.download} in your downloads folder.`;
  };
  $("copy").onclick = async () => {
    if (nothing()) return;
    const text = cleanFile();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.append(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      if (!ok) return ($("done").textContent = "Your browser didn’t allow copying. Save the GPX file instead, open it in your text editor and copy everything.");
    }
    $("done").textContent = "Copied. Now go to step 6 and paste it into your map.";
  };
  window.openTrail = show;
})();
