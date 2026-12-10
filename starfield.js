/* ==========================================================================
   BioNova Sci-Fi Starfield & Constellation Micro-Interactions
   Deep-space twinkling stars, cyan cursor constellation links & shooting stars
   ========================================================================== */
"use strict";

(function initBioNovaSciFiStars() {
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
    [226, 242, 255], // crisp ice-white starlight
    [226, 242, 255],
    [56, 189, 248],  // electric sky cyan
    [45, 212, 191],  // bioluminescent teal
    [129, 140, 248]  // cosmic indigo
  ];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(150, Math.max(60, Math.round((W * H) / 13000)));
    stars = Array.from({ length: count }, () => {
      const z = 0.25 + Math.random() * 0.85;
      return {
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.5 + z * 1.15,
        z,
        vx: (Math.random() - 0.5) * 0.06 * z,
        vy: -0.025 - Math.random() * 0.055 * z,
        phase: Math.random() * Math.PI * 2,
        speed: 0.008 + Math.random() * 0.018,
        col: COLORS[Math.floor(Math.random() * COLORS.length)]
      };
    });
  }

  function spawnMeteor() {
    if (meteors.length >= 2) return;
    meteors.push({
      x: Math.random() * W * 0.8 + W * 0.15,
      y: Math.random() * H * 0.32,
      vx: -4.8 - Math.random() * 3.0,
      vy: 2.2 + Math.random() * 1.8,
      life: 0,
      maxLife: 36 + Math.random() * 20
    });
  }

  let tick = 0;
  function frame() {
    if (!active || document.hidden) { rafId = null; return; }
    tick++;
    ctx.clearRect(0, 0, W, H);
    mouse.cx += (mouse.tx - mouse.cx) * 0.04;
    mouse.cy += (mouse.ty - mouse.cy) * 0.04;

    const isLight = document.documentElement.dataset.theme === "light";
    const near = [];

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.x += s.vx; s.y += s.vy;
      if (s.x < -10) s.x = W + 10;
      if (s.x > W + 10) s.x = -10;
      if (s.y < -10) s.y = H + 10;
      if (s.y > H + 10) s.y = -10;
      s.phase += s.speed;

      const px = s.x + mouse.cx * s.z * 16;
      const py = s.y + mouse.cy * s.z * 12;
      const alpha = (0.24 + 0.62 * (0.5 + 0.5 * Math.sin(s.phase))) * (isLight ? 0.45 : 1);
      const [r, g, b] = isLight ? [14, 165, 233] : s.col;

      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
      ctx.fill();

      if (s.r > 1.35 && !isLight) {
        ctx.beginPath();
        ctx.arc(px, py, s.r * 3.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r},${g},${b},${(alpha * 0.16).toFixed(3)})`;
        ctx.fill();
      }

      const dx = px - mouse.x, dy = py - mouse.y;
      if (dx * dx + dy * dy < 170 * 170) near.push({ x: px, y: py });
    }

    // Sci-fi cyan constellation web around cursor
    if (near.length > 1 && near.length <= 15) {
      ctx.lineWidth = 0.75;
      for (let i = 0; i < near.length; i++) {
        for (let j = i + 1; j < near.length; j++) {
          const d = Math.hypot(near[i].x - near[j].x, near[i].y - near[j].y);
          if (d < 120) {
            const a = (1 - d / 120) * (isLight ? 0.16 : 0.28);
            ctx.strokeStyle = `rgba(56, 189, 248, ${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(near[i].x, near[i].y);
            ctx.lineTo(near[j].x, near[j].y);
            ctx.stroke();
          }
        }
      }
    }

    // Crisp shooting star streak
    if (!isLight && tick % 340 === 0 && Math.random() < 0.7) spawnMeteor();
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.x += m.vx; m.y += m.vy; m.life++;
      const prog = m.life / m.maxLife;
      const alpha = Math.sin(prog * Math.PI) * 0.78;
      const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 11, m.y - m.vy * 11);
      grad.addColorStop(0, `rgba(240, 249, 255, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.4, `rgba(56, 189, 248, ${(alpha * 0.55).toFixed(3)})`);
      grad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.5;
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
    if (btn) btn.textContent = active ? "✦ 星空" : "無星空";
    try { localStorage.setItem("bionova-stars", active ? "1" : "0"); } catch (e) {}
    if (active) start();
    else if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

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

  window.addEventListener("pointerleave", () => { mouse.x = -9999; mouse.y = -9999; }, { passive: true });
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && active) start(); });

  const starsBtn = document.getElementById("stars-btn");
  if (starsBtn) starsBtn.addEventListener("click", () => setStarsEnabled(!active));

  resize();
  const saved = (() => { try { return localStorage.getItem("bionova-stars"); } catch (e) { return null; } })();
  setStarsEnabled(saved === null ? !RMOT() : saved === "1");
})();
