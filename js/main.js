(() => {
  "use strict";

  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const audio = new window.GameAudio();
  const environment = new window.GeodeEnvironment(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  const layout = new window.GameLayout(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  const facets = new window.QuartzFacets(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  const hazards = new window.ResonantShards(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  const hud = new window.GameHUD(LOGICAL_WIDTH, LOGICAL_HEIGHT);

  layout.audio = audio;
  layout.loadLevel(1); // Start on beginner-friendly Level 1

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

  function getPointerCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * LOGICAL_HEIGHT,
    };
  }

  function syncUIButtons() {
    const btnPause = document.getElementById("btn-pause");
    const btnLevel = document.getElementById("btn-level");
    const btnMute = document.getElementById("btn-mute");
    if (btnPause) {
      btnPause.textContent = layout.paused ? "Resume" : "Pause";
      btnPause.classList.toggle("active", layout.paused);
    }
    if (btnLevel) {
      btnLevel.textContent = `Level ${layout.currentLevel}`;
    }
    if (btnMute) {
      btnMute.textContent = audio.muted ? "Muted" : "Audio On";
      btnMute.classList.toggle("active", audio.muted);
    }
  }

  function togglePause() {
    if (layout.gameState !== "PLAYING") return;
    layout.paused = !layout.paused;
    syncUIButtons();
  }

  function update(dt) {
    state.elapsed += dt;
    environment.update(dt);
    if (!layout.paused) {
      layout.update(dt);
      facets.update(dt, layout, hazards);
      hazards.update(dt, layout);
    }
  }

  function render() {
    environment.render(ctx);
    layout.render(ctx);
    facets.render(ctx);
    hazards.render(ctx);
    hud.render(ctx, layout);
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

  function handleKeyDown(event) {
    if (event.repeat) return;
    audio.unlock();
    const key = event.key.toLowerCase();

    if (key === "m") {
      const muted = audio.toggleMute();
      layout._showFeedback(muted ? "AUDIO MUTED" : "AUDIO ON");
      syncUIButtons();
      return;
    }

    if (key === "p" || key === "escape") {
      togglePause();
      return;
    }

    if (layout.paused) return;

    if (layout.gameState !== "PLAYING") {
      if (key === "enter" || (key === " " && layout.gameState === "WIN")) {
        event.preventDefault();
        if (layout.gameState === "WIN") {
          layout.loadLevel(layout.currentLevel === 1 ? 2 : 1);
        } else {
          layout.reset();
        }
        return;
      }
      if (key === "r") {
        layout.reset();
        return;
      }
    }

    if (key === "1" || key === "q") {
      layout.toggleValve("valve-left");
    } else if (key === "2" || key === "w" || key === " ") {
      event.preventDefault();
      layout.toggleValve("valve-center");
    } else if (key === "3" || key === "e") {
      layout.toggleValve("valve-right");
    } else if (key === "4" || key === "s") {
      layout.toggleValve("valve-bottom");
    } else if (key === "a" || key === "arrowleft") {
      layout.interactNode("node-a");
    } else if (key === "d" || key === "arrowright") {
      layout.interactNode("node-b");
    } else if (key === "c" || key === "arrowdown") {
      layout.interactNode("node-c");
    } else if (key === "f") {
      facets.rotateAll();
    } else if (key === "l") {
      layout.loadLevel(layout.currentLevel === 1 ? 2 : 1);
      syncUIButtons();
    } else if (key === "r") {
      layout.reset();
      layout.paused = false;
      syncUIButtons();
    }
  }

  function init() {
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("keydown", handleKeyDown);

    const btnPause = document.getElementById("btn-pause");
    const btnRestart = document.getElementById("btn-restart");
    const btnLevel = document.getElementById("btn-level");
    const btnMute = document.getElementById("btn-mute");

    if (btnPause) {
      btnPause.addEventListener("click", () => {
        audio.unlock();
        togglePause();
      });
    }
    if (btnRestart) {
      btnRestart.addEventListener("click", () => {
        audio.unlock();
        layout.paused = false;
        layout.reset();
        syncUIButtons();
      });
    }
    if (btnLevel) {
      btnLevel.addEventListener("click", () => {
        audio.unlock();
        layout.paused = false;
        layout.loadLevel(layout.currentLevel === 1 ? 2 : 1);
        syncUIButtons();
      });
    }
    if (btnMute) {
      btnMute.addEventListener("click", () => {
        audio.unlock();
        const muted = audio.toggleMute();
        layout._showFeedback(muted ? "AUDIO MUTED" : "AUDIO ON");
        syncUIButtons();
      });
    }
    syncUIButtons();
    canvas.addEventListener("mousemove", (event) => {
      const { x, y } = getPointerCoords(event);
      layout.setPointer(x, y);
      facets.setPointer(x, y);
      hazards.setPointer(x, y);
      canvas.style.cursor = layout.hovered || facets.hovered || hazards.hovered ? "pointer" : "default";
    });
    canvas.addEventListener("click", (event) => {
      audio.unlock();
      if (layout.paused) return;
      if (layout.gameState !== "PLAYING") {
        if (layout.gameState === "WIN") {
          layout.loadLevel(layout.currentLevel === 1 ? 2 : 1);
        } else {
          layout.reset();
        }
        return;
      }
      const { x, y } = getPointerCoords(event);
      if (!hazards.handleClick(x, y, layout) && !facets.handleClick(x, y)) {
        layout.handleClick(x, y);
      }
    });
    canvas.addEventListener("mouseleave", () => {
      layout.setPointer(-1, -1);
      facets.setPointer(-1, -1);
      hazards.setPointer(-1, -1);
      canvas.style.cursor = "default";
    });
    requestAnimationFrame(gameLoop);
  }

  init();
})();
