/* ==========================================================================
   BioNova Starfield & Tactile Micro-Interaction Engine
   Lightweight interactive constellation canvas + magnetic spotlight cards
   ========================================================================== */
"use strict";

(function initBioNovaAtmosphere() {
  const RMOT = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.getElementById("starfield");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let W = 0, H = 0, dpr = 1;
  let stars = [];
  let meteors = [];
  let mouse = { x: -9999, y: -9999, tx: 0, ty: 0, cx: 0, cy: 0 };
  let active = true;
  let rafId = null;

  const COLORS = [
    [226, 240, 255], // crisp starlight
    [226, 240, 255],
    [174, 181, 231],  // bioluminescent teal
    [167, 139, 250], // nebula violet
    [210, 196, 243]   // supernova gold
  ];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(170, Math.max(55, Math.round((W * H) / 9000)));
    stars = Array.from({ length: count }, () => {
      const z = 0.25 + Math.random() * 0.85;
      const col = COLORS[Math.floor(Math.random() * COLORS.length)];
      return {
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.35 + z * 0.7,
        z,
        vx: (Math.random() - 0.5) * 0.08 * z,
        vy: -0.03 - Math.random() * 0.07 * z,
        phase: Math.random() * Math.PI * 2,
        speed: 0.008 + Math.random() * 0.018,
        col
      };
    });
  }

  function spawnMeteor() {
    if (meteors.length >= 2) return;
    meteors.push({
      x: Math.random() * W * 0.85 + W * 0.1,
      y: Math.random() * H * 0.35,
      vx: -4.2 - Math.random() * 3.2,
      vy: 2.1 + Math.random() * 1.8,
      life: 0,
      maxLife: 34 + Math.random() * 22
    });
  }

  let tick = 0;
  function frame() {
    if (!active || document.hidden) { rafId = null; return; }
    tick++;
    ctx.clearRect(0, 0, W, H);

    // Smooth parallax easing
    mouse.cx += (mouse.tx - mouse.cx) * 0.04;
    mouse.cy += (mouse.ty - mouse.cy) * 0.04;

    const isLight = document.documentElement.dataset.theme === "light";
    const near = [];

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.x += s.vx;
      s.y += s.vy;
      if (s.x < -10) s.x = W + 10;
      if (s.x > W + 10) s.x = -10;
      if (s.y < -10) s.y = H + 10;
      if (s.y > H + 10) s.y = -10;
      s.phase += s.speed;

      const px = s.x + mouse.cx * s.z * 18;
      const py = s.y + mouse.cy * s.z * 14;
      const alpha = (0.28 + 0.58 * (0.5 + 0.5 * Math.sin(s.phase))) * (isLight ? 0.55 : 1);

      const [r, g, b] = isLight ? [13, 148, 136] : s.col;
      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
      ctx.fill();

      // Subtle starlight halo for brighter stars
      if (s.r > 1.45 && !isLight) {
        ctx.beginPath();
        ctx.arc(px, py, s.r * 3.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r},${g},${b},${(alpha * 0.14).toFixed(3)})`;
        ctx.fill();
      }

      // Collect stars near cursor for gentle constellation links
      const dx = px - mouse.x;
      const dy = py - mouse.y;
      const dist2 = dx * dx + dy * dy;
      if (dist2 < 175 * 175) near.push({ x: px, y: py, d: Math.sqrt(dist2) });
    }

    // Draw subtle constellation lines around pointer
    if (near.length > 1 && near.length <= 16) {
      ctx.lineWidth = 0.7;
      for (let i = 0; i < near.length; i++) {
        for (let j = i + 1; j < near.length; j++) {
          const dx = near[i].x - near[j].x;
          const dy = near[i].y - near[j].y;
          const d = Math.hypot(dx, dy);
          if (d < 120) {
            const a = (1 - d / 120) * (isLight ? 0.14 : 0.22);
            ctx.strokeStyle = `rgba(183, 163, 235, ${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(near[i].x, near[i].y);
            ctx.lineTo(near[j].x, near[j].y);
            ctx.stroke();
          }
        }
      }
    }

    // Rare gentle shooting star in dark mode
    if (!isLight && tick % 420 === 0 && Math.random() < 0.65) spawnMeteor();
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.x += m.vx;
      m.y += m.vy;
      m.life++;
      const prog = m.life / m.maxLife;
      const alpha = Math.sin(prog * Math.PI) * 0.7;
      const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 11, m.y - m.vy * 11);
      grad.addColorStop(0, `rgba(226, 248, 255, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.4, `rgba(183, 163, 235, ${(alpha * 0.5).toFixed(3)})`);
      grad.addColorStop(1, "rgba(183, 163, 235, 0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x - m.vx * 11, m.y - m.vy * 11);
      ctx.stroke();
      if (m.life >= m.maxLife) meteors.splice(i, 1);
    }

    rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (RMOT() || !active) return;
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  function setStarsEnabled(on) {
    active = !!on;
    document.body.classList.toggle("stars-off", !active);
    const btn = document.getElementById("stars-btn");
    if (btn) {
      btn.textContent = active ? "✦ 星空開" : "✦ 星空關";
      btn.setAttribute("aria-pressed", String(active));
    }
    try { localStorage.setItem("bionova-stars", active ? "1" : "0"); } catch (e) {}
    if (active) {
      if (RMOT()) { frame(); if (rafId) cancelAnimationFrame(rafId); rafId = null; }
      else start();
    }
    else if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

  // Magnetic cursor spotlight tracking for cards + parallax for starfield
  window.addEventListener("pointermove", e => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    if (W > 0 && H > 0) {
      mouse.tx = (e.clientX / W - 0.5) * 2;
      mouse.ty = (e.clientY / H - 0.5) * 2;
    }
    const card = e.target.closest && e.target.closest(".panel,.result,.rec,.soft,.q-card,.qcell");
    if (card) {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", (e.clientX - r.left) + "px");
      card.style.setProperty("--my", (e.clientY - r.top) + "px");
    }
  }, { passive: true });

  window.addEventListener("pointerleave", () => {
    mouse.x = -9999;
    mouse.y = -9999;
  }, { passive: true });

  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && active) start(); });

  const starsBtn = document.getElementById("stars-btn");
  if (starsBtn) starsBtn.addEventListener("click", () => setStarsEnabled(!active));

  resize();
  const saved = (() => { try { return localStorage.getItem("bionova-stars"); } catch (e) { return null; } })();
  setStarsEnabled(saved === null ? !RMOT() : saved === "1");
})();
