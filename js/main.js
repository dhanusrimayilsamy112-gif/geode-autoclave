(() => {
  "use strict";

  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const state = {
    elapsed: 0,
    lastTimestamp: 0,
  };

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_WIDTH * dpr;
    canvas.height = LOGICAL_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function update(dt) {
    state.elapsed += dt;
  }

  function drawBackground() {
    const grad = ctx.createRadialGradient(
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.5,
      40,
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.5,
      LOGICAL_WIDTH * 0.6
    );
    grad.addColorStop(0, "#1d2236");
    grad.addColorStop(1, "#0d1018");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle calibration grid
    ctx.strokeStyle = "rgba(155, 109, 255, 0.08)";
    ctx.lineWidth = 1;
    const step = 48;
    ctx.beginPath();
    for (let x = step; x < LOGICAL_WIDTH; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, LOGICAL_HEIGHT);
    }
    for (let y = step; y < LOGICAL_HEIGHT; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(LOGICAL_WIDTH, y);
    }
    ctx.stroke();
  }

  function drawChamberPreview() {
    const cx = LOGICAL_WIDTH / 2;
    const cy = LOGICAL_HEIGHT / 2;
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 2.2);

    // Outer autoclave ring
    ctx.save();
    ctx.translate(cx, cy);

    ctx.beginPath();
    ctx.arc(0, 0, 128, 0, Math.PI * 2);
    ctx.strokeStyle = "#3a4361";
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 108, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(155, 109, 255, ${0.35 + pulse * 0.35})`;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Geode core silhouette
    ctx.beginPath();
    const sides = 7;
    const baseRadius = 56;
    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * Math.PI * 2 + state.elapsed * 0.25;
      const r = baseRadius + (i % 2 === 0 ? 6 : -5);
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(155, 109, 255, ${0.22 + pulse * 0.14})`;
    ctx.fill();
    ctx.strokeStyle = "#c8a8ff";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.restore();

    // Status label
    ctx.fillStyle = "#eef1f7";
    ctx.font = "600 22px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("GEODE AUTOCLAVE", cx, cy + 178);

    ctx.fillStyle = "#98a2bd";
    ctx.font = "400 14px system-ui, -apple-system, sans-serif";
    ctx.fillText("Phase 1 Ready · Open to begin building gameplay", cx, cy + 204);
  }

  function render() {
    drawBackground();
    drawChamberPreview();
  }

  function gameLoop(timestamp) {
    if (state.lastTimestamp === 0) {
      state.lastTimestamp = timestamp;
    }
    const dt = Math.min((timestamp - state.lastTimestamp) / 1000, 0.05);
    state.lastTimestamp = timestamp;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  function init() {
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    requestAnimationFrame(gameLoop);
  }

  init();
})();
