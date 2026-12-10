/* ==========================================================================
   BioNova Starfield — Restrained Night-Sky Micro-Atmosphere
   Delicate silver-white pinpoint stars with subtle parallax depth
   ========================================================================== */
"use strict";

(function initBioNovaStarlight() {
  const RMOT = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.getElementById("starfield");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let W = 0, H = 0, dpr = 1;
  let stars = [];
  let mouse = { tx: 0, ty: 0, cx: 0, cy: 0 };
  let active = true;
  let rafId = null;

  // Restrained monochrome starlight + subtle cool ice-blue tint
  const COLORS = [
    [255, 255, 255],
    [244, 244, 248],
    [226, 232, 240],
    [199, 210, 254]
  ];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(115, Math.max(45, Math.round((W * H) / 18000)));
    stars = Array.from({ length: count }, () => {
      const z = 0.2 + Math.random() * 0.8;
      return {
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.45 + z * 0.85,
        z,
        vy: -0.018 - Math.random() * 0.035 * z,
        phase: Math.random() * Math.PI * 2,
        speed: 0.005 + Math.random() * 0.011,
        col: COLORS[Math.floor(Math.random() * COLORS.length)]
      };
    });
  }

  function frame() {
    if (!active || document.hidden) { rafId = null; return; }
    ctx.clearRect(0, 0, W, H);
    mouse.cx += (mouse.tx - mouse.cx) * 0.035;
    mouse.cy += (mouse.ty - mouse.cy) * 0.035;

    const isLight = document.documentElement.dataset.theme === "light";
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.y += s.vy;
      if (s.y < -6) { s.y = H + 6; s.x = Math.random() * W; }
      s.phase += s.speed;

      const px = s.x + mouse.cx * s.z * 10;
      const py = s.y + mouse.cy * s.z * 8;
      const alpha = (0.14 + 0.44 * (0.5 + 0.5 * Math.sin(s.phase))) * (isLight ? 0.35 : 1);
      const [r, g, b] = isLight ? [100, 116, 139] : s.col;

      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
      ctx.fill();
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
    if (btn) btn.textContent = active ? "星空" : "無星空";
    try { localStorage.setItem("bionova-stars", active ? "1" : "0"); } catch (e) {}
    if (active) start();
    else if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

  window.addEventListener("pointermove", e => {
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

  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && active) start(); });

  const starsBtn = document.getElementById("stars-btn");
  if (starsBtn) starsBtn.addEventListener("click", () => setStarsEnabled(!active));

  resize();
  const saved = (() => { try { return localStorage.getItem("bionova-stars"); } catch (e) { return null; } })();
  setStarsEnabled(saved === null ? !RMOT() : saved === "1");
})();
