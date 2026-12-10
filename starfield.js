/* BioNova · subtle, time-based starlight for the background and observatory. */
"use strict";

(function initBioNovaAtmosphere() {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const background = document.getElementById("starfield");
  if (!background) return;
  const hero = document.querySelector(".observatory-hero");
  const orbit = hero && hero.querySelector(".orbital-art");
  const button = document.getElementById("stars-btn");
  const colors = [[225, 232, 255], [196, 181, 251], [155, 192, 240], [234, 224, 255]];
  const pointer = { x: -1000, y: -1000, nx: 0, ny: 0, inside: false };
  const parallax = { x: 0, y: 0, orbitX: 0, orbitY: 0 };
  const scenes = [];
  let enabled = true;
  let raf = null;
  let previous = 0;
  let elapsed = 0;
  let nextMeteor = 8;

  function addScene(canvas, local) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) scenes.push({ canvas, ctx, local, width: 0, height: 0, stars: [], sparks: [], meteors: [] });
  }
  addScene(background, false);
  addScene(document.getElementById("hero-starfield"), true);
  if (!scenes.length) return;

  function bounds(scene) {
    return scene.local ? scene.canvas.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  }

  function fit(scene, rect) {
    const width = Math.round(rect.width), height = Math.round(rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!width || !height) return false;
    if (scene.width === width && scene.height === height && scene.dpr === dpr) return true;
    scene.width = width; scene.height = height; scene.dpr = dpr;
    scene.canvas.width = Math.round(width * dpr);
    scene.canvas.height = Math.round(height * dpr);
    scene.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = scene.local
      ? Math.max(28, Math.min(72, Math.round(width * height / 5500)))
      : Math.max(65, Math.min(175, Math.round(width * height / 8500)));
    scene.stars = Array.from({ length: count }, () => ({
      x: Math.random() * width, y: Math.random() * height,
      depth: 0.25 + Math.random() * 0.75,
      radius: 0.35 + Math.random() * 1.05,
      phase: Math.random() * Math.PI * 2,
      speed: 0.4 + Math.random() * 0.65,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));
    return true;
  }

  function paint(scene, rect, dt, animate, light) {
    if (!fit(scene, rect)) return;
    const { ctx, width, height } = scene;
    ctx.clearRect(0, 0, width, height);
    const px = pointer.x - rect.left, py = pointer.y - rect.top;
    const nearby = [];
    const hover = animate && pointer.inside && px >= 0 && px <= width && py >= 0 && py <= height;
    const range = scene.local ? 170 : 200;

    if (hover) {
      const glow = ctx.createRadialGradient(px, py, 0, px, py, range);
      glow.addColorStop(0, light ? "rgba(104,80,176,.045)" : "rgba(172,151,242,.055)");
      glow.addColorStop(1, "rgba(172,151,242,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(px - range, py - range, range * 2, range * 2);
    }

    for (const star of scene.stars) {
      if (animate) {
        star.x += dt * (1.8 + star.depth * 3.2);
        star.y -= dt * (0.7 + star.depth * 1.2);
        if (star.x > width + 24) star.x = -24;
        if (star.y < -24) star.y = height + 24;
      }
      const shift = animate ? (scene.local ? 11 : 18) * star.depth : 0;
      let x = star.x + parallax.x * shift, y = star.y + parallax.y * shift * 0.65;
      const dx = x - px, dy = y - py, distance = Math.hypot(dx, dy);
      const proximity = hover ? Math.max(0, 1 - distance / range) : 0;
      // A small outward nudge makes the stars respond without chasing the cursor.
      if (proximity && distance > 1) {
        x += dx / distance * proximity * 5;
        y += dy / distance * proximity * 5;
      }
      const twinkle = animate ? 0.68 + 0.22 * Math.sin(elapsed * star.speed + star.phase) : 0.72;
      const alpha = Math.min(0.95, twinkle + proximity * 0.25) * (light ? 0.48 : 1);
      const color = light ? [103, 90, 155] : star.color;
      const radius = star.radius + proximity * 0.45;
      if (proximity > 0.1 || star.radius > 1.05) {
        ctx.beginPath(); ctx.arc(x, y, radius * 3.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${color.join(",")},${alpha * (0.06 + proximity * 0.08)})`;
        ctx.fill();
      }
      ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${color.join(",")},${alpha})`; ctx.fill();
      if (hover && distance < range) nearby.push({ x, y, distance });
    }

    // Bound work to seven nearby stars and two short links per star.
    const constellation = nearby.sort((a, b) => a.distance - b.distance).slice(0, 7);
    ctx.lineWidth = 0.65;
    for (let i = 0; i < constellation.length; i++) {
      for (let j = i + 1; j < Math.min(i + 3, constellation.length); j++) {
        const a = constellation[i], b = constellation[j];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (distance > 145) continue;
        const fade = (1 - distance / 145) * (1 - Math.max(a.distance, b.distance) / range);
        ctx.strokeStyle = `rgba(${light ? "112,86,178" : "190,172,250"},${fade * (light ? 0.24 : 0.52)})`;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }

    scene.sparks = scene.sparks.filter(spark => elapsed - spark.at < 1.15);
    for (const spark of scene.sparks) {
      const age = (elapsed - spark.at) / 1.15, radius = 5 + age * 48;
      ctx.strokeStyle = `rgba(192,171,255,${(1 - age) * 0.22})`;
      ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(spark.x, spark.y, radius, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const angle = spark.angle + i * Math.PI / 4;
        const x = spark.x + Math.cos(angle) * radius, y = spark.y + Math.sin(angle) * radius;
        ctx.fillStyle = `rgba(${light ? "103,80,166" : "221,209,255"},${(1 - age) * 0.75})`;
        ctx.beginPath(); ctx.arc(x, y, 1.2 * (1 - age) + 0.25, 0, Math.PI * 2); ctx.fill();
      }
    }

    scene.meteors = scene.meteors.filter(meteor => elapsed - meteor.at < 1.5);
    for (const meteor of scene.meteors) {
      const age = (elapsed - meteor.at) / 1.5;
      const x = meteor.x - age * 220, y = meteor.y + age * 95;
      const tail = ctx.createLinearGradient(x, y, x + 68, y - 29);
      tail.addColorStop(0, `rgba(226,219,255,${Math.sin(age * Math.PI) * 0.6})`);
      tail.addColorStop(1, "rgba(185,163,247,0)");
      ctx.strokeStyle = tail; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 68, y - 29); ctx.stroke();
    }
  }

  function draw(dt, animate) {
    const light = document.documentElement.dataset.theme === "light";
    const easing = 1 - Math.exp(-dt * 5);
    parallax.x += (pointer.nx - parallax.x) * easing;
    parallax.y += (pointer.ny - parallax.y) * easing;
    let orbitX = 0, orbitY = 0;
    for (const scene of scenes) {
      // Hidden sections do no work; their canvas is fitted when shown again.
      if (scene.local && !scene.canvas.getClientRects().length) continue;
      const rect = bounds(scene);
      if (scene.local && (rect.bottom < 0 || rect.top > window.innerHeight)) continue;
      paint(scene, rect, dt, animate, light);
      if (scene.local && animate && pointer.inside && pointer.x >= rect.left && pointer.x <= rect.left + rect.width && pointer.y >= rect.top && pointer.y <= rect.top + rect.height) {
        orbitX = (pointer.x - rect.left - rect.width / 2) / rect.width * 14;
        orbitY = (pointer.y - rect.top - rect.height / 2) / rect.height * 10;
      }
    }
    parallax.orbitX += (orbitX - parallax.orbitX) * easing;
    parallax.orbitY += (orbitY - parallax.orbitY) * easing;
    if (orbit) orbit.style.transform = animate ? `translate3d(${parallax.orbitX.toFixed(2)}px,${parallax.orbitY.toFixed(2)}px,0)` : "";
  }

  function stop() {
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null; previous = 0;
  }
  function frame(now) {
    raf = null;
    if (!enabled || document.hidden || motion.matches) return;
    if (!previous || now - previous >= 1000 / 30) {
      const dt = previous ? Math.min((now - previous) / 1000, 0.1) : 1 / 30;
      previous = now; elapsed += dt;
      if (elapsed >= nextMeteor) {
        nextMeteor = elapsed + 10 + Math.random() * 8;
        const scene = scenes[0];
        if (document.documentElement.dataset.theme !== "light" && scene.width) {
          scene.meteors.push({ x: scene.width * (0.35 + Math.random() * 0.6), y: scene.height * Math.random() * 0.3, at: elapsed });
        }
      }
      draw(dt, true);
    }
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (enabled && !document.hidden && !motion.matches && raf === null) raf = requestAnimationFrame(frame);
  }
  function refresh() {
    stop();
    if (enabled && !document.hidden) {
      draw(1 / 30, false);
      start();
    }
  }
  function setEnabled(value) {
    enabled = value;
    document.body.classList.toggle("stars-off", !enabled);
    if (button) {
      button.textContent = enabled ? "✦ 星空開" : "✦ 星空關";
      button.setAttribute("aria-pressed", String(enabled));
      button.title = enabled ? "暫停星空微互動" : "開啟星空微互動";
    }
    try { localStorage.setItem("bionova-stars", enabled ? "1" : "0"); } catch (_) {}
    refresh();
    if (!enabled && orbit) orbit.style.transform = "";
  }
  function resetPointer() {
    pointer.inside = false; pointer.nx = 0; pointer.ny = 0;
  }

  window.addEventListener("pointermove", event => {
    if (!enabled || motion.matches || event.pointerType === "touch") return;
    pointer.x = event.clientX; pointer.y = event.clientY; pointer.inside = true;
    pointer.nx = (event.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
    pointer.ny = (event.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
  }, { passive: true });
  window.addEventListener("pointerdown", event => {
    if (!enabled || motion.matches || (event.button != null && event.button !== 0)) return;
    const target = event.target;
    if (!target.closest || target.closest("a,button,input,select,textarea,summary,dialog,[contenteditable],.panel,.result,.workspace-overview")) return;
    if (!target.closest(".observatory-hero") && !target.matches("body,.app-shell,.stage,main.wrap,section[data-view]")) return;
    for (const scene of scenes) {
      const rect = bounds(scene), x = event.clientX - rect.left, y = event.clientY - rect.top;
      if (x >= 0 && x <= rect.width && y >= 0 && y <= rect.height) {
        scene.sparks.push({ x, y, at: elapsed, angle: Math.random() * Math.PI });
        if (scene.sparks.length > 4) scene.sparks.shift();
      }
    }
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", resetPointer, { passive: true });
  window.addEventListener("blur", resetPointer);
  window.addEventListener("resize", refresh, { passive: true });
  // A static scene is redrawn for route and theme changes in reduced-motion mode.
  window.addEventListener("hashchange", refresh);
  new MutationObserver(() => { if (motion.matches) refresh(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); else refresh(); });
  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", refresh);
  motion.addEventListener("change", () => { resetPointer(); refresh(); });
  if (hero && typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => { if (motion.matches) refresh(); }).observe(hero);
  }
  if (button) button.addEventListener("click", () => setEnabled(!enabled));
  let saved = null;
  try { saved = localStorage.getItem("bionova-stars"); } catch (_) {}
  setEnabled(saved !== "0");
})();
