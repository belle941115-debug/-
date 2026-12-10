/* ==========================================================================
   BioNova Celestial Observatory Canvas
   Fine champagne-gold astrolabe rings + drifting starlight + subtle cursor resonance
   ========================================================================== */
"use strict";

(function initBioNovaObservatoryCanvas() {
  const RMOT = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.getElementById("starfield");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let W = 0, H = 0, dpr = 1;
  let stars = [];
  let mouse = { x: -9999, y: -9999, tx: 0, ty: 0, cx: 0, cy: 0 };
  let active = true;
  let rafId = null;
  let angle = 0;

  // Warm champagne gold, ivory starlight, soft pearl teal
  const COLORS = [
    [245, 241, 232], // warm ivory
    [245, 241, 232],
    [223, 193, 134], // champagne gold
    [238, 217, 174], // soft brass
    [134, 212, 198]  // muted seafoam pearl
  ];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(130, Math.max(50, Math.round((W * H) / 15000)));
    stars = Array.from({ length: count }, () => {
      const z = 0.25 + Math.random() * 0.85;
      return {
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.45 + z * 1.05,
        z,
        vy: -0.02 - Math.random() * 0.04 * z,
        vx: (Math.random() - 0.5) * 0.025 * z,
        phase: Math.random() * Math.PI * 2,
        speed: 0.006 + Math.random() * 0.014,
        col: COLORS[Math.floor(Math.random() * COLORS.length)]
      };
    });
  }

  function drawAstrolabe(isLight) {
    // Signature etched astronomical astrolabe dial in upper-right cosmos
    const cx = W * 0.86 + mouse.cx * -14;
    const cy = H * 0.22 + mouse.cy * -10;
    const baseR = Math.min(W, H) * 0.34;
    const strokeCol = isLight ? "140, 110, 62" : "223, 193, 134";

    ctx.save();
    ctx.translate(cx, cy);

    // Outer dashed ecliptic ring (slow rotation)
    ctx.save();
    ctx.rotate(angle);
    ctx.strokeStyle = `rgba(${strokeCol}, ${isLight ? 0.1 : 0.085})`;
    ctx.lineWidth = 0.9;
    ctx.setLineDash([2, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, baseR, 0, Math.PI * 2);
    ctx.stroke();

    // Degree tick marks around middle ring
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(${strokeCol}, ${isLight ? 0.11 : 0.095})`;
    const rTick = baseR * 0.78;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const len = i % 4 === 0 ? 9 : 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rTick, Math.sin(a) * rTick);
      ctx.lineTo(Math.cos(a) * (rTick + len), Math.sin(a) * (rTick + len));
      ctx.stroke();
    }
    ctx.restore();

    // Counter-rotating inner orbital ellipse
    ctx.save();
    ctx.rotate(-angle * 1.4 - 0.45);
    ctx.strokeStyle = `rgba(${strokeCol}, ${isLight ? 0.09 : 0.075})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, baseR * 0.62, baseR * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Orbiting golden star node
    const ox = Math.cos(angle * 3.2) * baseR * 0.62;
    const oy = Math.sin(angle * 3.2) * baseR * 0.36;
    ctx.fillStyle = `rgba(${strokeCol}, ${isLight ? 0.45 : 0.65})`;
    ctx.beginPath();
    ctx.arc(ox, oy, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Subtle crosshair meridian lines
    ctx.strokeStyle = `rgba(${strokeCol}, ${isLight ? 0.06 : 0.05})`;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-baseR * 1.15, 0); ctx.lineTo(baseR * 1.15, 0);
    ctx.moveTo(0, -baseR * 1.15); ctx.lineTo(0, baseR * 1.15);
    ctx.stroke();

    ctx.restore();
  }

  function frame() {
    if (!active || document.hidden) { rafId = null; return; }
    ctx.clearRect(0, 0, W, H);
    angle += 0.00055;

    mouse.cx += (mouse.tx - mouse.cx) * 0.04;
    mouse.cy += (mouse.ty - mouse.cy) * 0.04;

    const isLight = document.documentElement.dataset.theme === "light";
    drawAstrolabe(isLight);

    const near = [];
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.x += s.vx; s.y += s.vy;
      if (s.y < -8) { s.y = H + 8; s.x = Math.random() * W; }
      if (s.x < -8) s.x = W + 8;
      if (s.x > W + 8) s.x = -8;
      s.phase += s.speed;

      const px = s.x + mouse.cx * s.z * 14;
      const py = s.y + mouse.cy * s.z * 10;
      const alpha = (0.2 + 0.55 * (0.5 + 0.5 * Math.sin(s.phase))) * (isLight ? 0.45 : 1);
      const [r, g, b] = isLight ? [154, 118, 60] : s.col;

      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
      ctx.fill();

      // Delicate 4-point star glint for the brightest gold stars
      if (s.r > 1.32 && !isLight) {
        ctx.strokeStyle = `rgba(${r},${g},${b},${(alpha * 0.35).toFixed(3)})`;
        ctx.lineWidth = 0.6;
        const gl = s.r * 3.4;
        ctx.beginPath();
        ctx.moveTo(px - gl, py); ctx.lineTo(px + gl, py);
        ctx.moveTo(px, py - gl); ctx.lineTo(px, py + gl);
        ctx.stroke();
      }

      const dx = px - mouse.x, dy = py - mouse.y;
      if (dx * dx + dy * dy < 155 * 155) near.push({ x: px, y: py });
    }

    // Subtle warm champagne constellation threads near cursor
    if (near.length > 1 && near.length <= 12) {
      ctx.lineWidth = 0.65;
      for (let i = 0; i < near.length; i++) {
        for (let j = i + 1; j < near.length; j++) {
          const d = Math.hypot(near[i].x - near[j].x, near[i].y - near[j].y);
          if (d < 110) {
            const a = (1 - d / 110) * (isLight ? 0.14 : 0.24);
            ctx.strokeStyle = `rgba(223, 193, 134, ${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(near[i].x, near[i].y);
            ctx.lineTo(near[j].x, near[j].y);
            ctx.stroke();
          }
        }
      }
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
    if (btn) btn.textContent = active ? "星盤開" : "星盤關";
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
