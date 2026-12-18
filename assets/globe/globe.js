(async function () {
  const root = document.querySelector('.academic-globe');
  if (!root) return;
  // Natural Earth public-domain land points. All rendering is local.
  const response = await fetch(root.dataset.map);
  if (!response.ok) return;
  const {land} = await response.json();
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const caption = root.querySelector('.globe-stop');
  const rad = Math.PI / 180;
  const point = (lon, lat) => [
    Math.sin(lon * rad) * Math.cos(lat * rad),
    Math.sin(lat * rad), Math.cos(lon * rad) * Math.cos(lat * rad)
  ];
  const dots = [];
  for (let i = 0; i < land.length; i += 2) dots.push(point(land[i], land[i + 1]));
  const stops = [
    ['Wenzhou, Zhejiang', 120.70, 28.00],
    ['Wuhan, Hubei', 114.36, 30.52],
    ['Bethlehem, PA', -75.38, 40.61],
    ['Austin, TX', -97.74, 30.28],
    ['Berkeley, CA', -122.26, 37.87]
  ].map(([name, lon, lat]) => ({name, lon, lat, xyz: point(lon, lat)}));
  canvas.setAttribute('aria-label', canvas.getAttribute('aria-label') + ' ' +
    stops.map(stop => stop.name).join(' → '));

  // Interpolate along great circles, including the high-latitude transpacific leg.
  function arc(a, b) {
    const angle = Math.acos(a.reduce((sum, v, i) => sum + v * b[i], 0));
    return Array.from({length: 121}, (_, i) => {
      const t = i / 120;
      return a.map((v, k) => (v * Math.sin((1 - t) * angle) +
        b[k] * Math.sin(t * angle)) / Math.sin(angle));
    });
  }
  const legs = stops.slice(1).map((stop, i) => arc(stops[i].xyz, stop.xyz));
  let index = 0, longitude = stops[0].lon, latitude = stops[0].lat;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = false, drag, timer, elapsed = 0;
  const ocean = ctx.createRadialGradient(149, 120, 12, 218, 218, 205);
  ocean.addColorStop(0, '#ffffff');
  ocean.addColorStop(.78, '#e7f4ff');
  ocean.addColorStop(1, '#b4d5ef');
  function circle(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  }
  function draw(active = stops[index]) {
    ctx.clearRect(0, 0, 440, 440);
    ctx.fillStyle = ocean;
    circle(220, 220, 204);
    const s = Math.sin(longitude * rad), c = Math.cos(longitude * rad);
    const t = Math.sin(latitude * rad), u = Math.cos(latitude * rad);
    function project([x, y, z]) {
      const depth = x * s + z * c;
      return [220 + 202 * (x * c - z * s), 220 - 202 * (y * u - depth * t), depth * u + y * t];
    }
    ctx.fillStyle = '#739bbd';
    for (const dot of dots) {
      const [x, y, z] = project(dot);
      if (z > 0) circle(x, y, 1.1 + 1.7 * z);
    }
    ctx.strokeStyle = '#095dab';
    ctx.lineWidth = 4;
    for (const leg of legs) {
      ctx.beginPath();
      let connected = false;
      for (const p of leg) {
        const [x,y,z] = project(p);
        if (z > 0) {
          if (connected) ctx.lineTo(x,y);
          else ctx.moveTo(x,y);
        }
        connected = z > 0;
      }
      ctx.stroke();
    }
    for (const stop of stops) {
      const [x, y, z] = project(stop.xyz);
      stop.screen = z > 0 ? [x,y] : null;
      if (!stop.screen) continue;
      ctx.fillStyle = '#fff';
      circle(x, y, 11);
      ctx.fillStyle = '#005bb2';
      circle(x, y, 8);
    }
    caption.hidden = !active?.screen;
    if (active?.screen) {
      const [x,y] = active.screen;
      ctx.fillStyle = '#fff';
      circle(x,y,14);
      ctx.fillStyle = '#d55519';
      circle(x,y,10);
      caption.textContent = active.name;
    }
  }
  function focusStop(i) {
    index = (i + stops.length) % stops.length;
    ({lon: longitude, lat: latitude} = stops[index]);
    elapsed = 0;
    draw();
  }
  function tick() {
    elapsed += 40;
    if (elapsed < 2600) return;
    // Start a new tour without drawing a return leg to Wenzhou.
    if (!legs[index]) return focusStop(0);
    const progress = (elapsed - 2600) / (index === 1 ? 4000 : 1500);
    if (progress >= 1) return focusStop(index + 1);
    const [x,y,z] = legs[index][Math.round(60 * (1 - Math.cos(Math.PI * progress)))];
    longitude = Math.atan2(x,z) / rad;
    latitude = Math.asin(y) / rad;
    draw(null);
    ctx.fillStyle = '#d55519';
    circle(220,220,8);
  }
  function update() {
    clearInterval(timer);
    if (playing && visible && !document.hidden && !drag) timer = setInterval(tick, 40);
  }
  function nearest(e) {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * 440 / r.width;
    const y = (e.clientY - r.top) * 440 / r.height;
    let best = 27, hit = null;
    for (const stop of stops) {
      if (!stop.screen) continue;
      const d = Math.hypot(x - stop.screen[0], y - stop.screen[1]);
      if (d < best) { best = d; hit = stop; }
    }
    return hit;
  }
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    drag = {x: e.clientX, y: e.clientY, longitude, latitude};
    update();
  };
  canvas.onpointermove = e => {
    if (!drag || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
    drag.moved = true;
    elapsed = 0;
    playing = false;
    longitude = drag.longitude - (e.clientX - drag.x) * .65;
    latitude = Math.max(-90, Math.min(90, drag.latitude + (e.clientY - drag.y) * .65));
    draw(null);
  };
  canvas.onpointerup = e => {
    const stop = nearest(e);
    if (drag?.moved) {
      if (stop) focusStop(stops.indexOf(stop));
    } else if (stop && stop !== stops[index]) {
      playing = false;
      focusStop(stops.indexOf(stop));
    } else {
      toggleJourney();
    }
  };
  canvas.onlostpointercapture = () => { drag = null; update(); };
  function toggleJourney() {
    playing = !playing;
    if (playing && !elapsed) focusStop(index);
    update();
  }
  canvas.onkeydown = e => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) toggleJourney();
      return;
    }
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    playing = false;
    focusStop(index + (e.key === 'ArrowRight' ? 1 : -1));
    update();
  };

  root.hidden = false;
  draw();
  document.addEventListener('visibilitychange', update);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(canvas);
  update();
})().catch(error => console.warn('Globe unavailable', error));
