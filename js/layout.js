(() => {
  "use strict";

  class GameLayout {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.time = 0;
      this.hovered = null;
      this.steamPuffs = [];
      this.feedbackText = "";
      this.feedbackTimer = 0;

      this.pressureLimits = {
        minSafe: 0.25, // 25 PSI
        maxSafe: 0.78, // 78 PSI
      };

      this.nodes = [
        {
          id: "node-a",
          label: "NODE A",
          x: 240,
          y: 256,
          radius: 70,
          pressure: 0.44,
          pressureDelta: 0,
          temp: 128,
          sealed: true,
          pulseTimer: 0,
          accent: "#9a63ff",
        },
        {
          id: "node-b",
          label: "NODE B",
          x: 720,
          y: 256,
          radius: 70,
          pressure: 0.56,
          pressureDelta: 0,
          temp: 134,
          sealed: true,
          pulseTimer: 0,
          accent: "#49c9c0",
        },
        {
          id: "node-c",
          label: "NODE C",
          x: 480,
          y: 356,
          radius: 56,
          pressure: 0.5,
          pressureDelta: 0,
          temp: 131,
          sealed: true,
          pulseTimer: 0,
          accent: "#ff9c4a",
        },
      ];

      this.valves = [
        { id: "valve-left", label: "V-1", keyHint: "1/Q", x: 376, y: 256, r: 21, angle: 0, flowLevel: 0, isOpen: false, targetNodes: ["node-a"] },
        { id: "valve-center", label: "RELIEF", keyHint: "2/W", x: 480, y: 186, r: 19, angle: 0, flowLevel: 0, isOpen: false, targetNodes: ["node-a", "node-b", "node-c"] },
        { id: "valve-right", label: "V-2", keyHint: "3/E", x: 584, y: 256, r: 21, angle: 0, flowLevel: 0, isOpen: false, targetNodes: ["node-b"] },
        { id: "valve-bottom", label: "V-3", keyHint: "4/S", x: 480, y: 294, r: 18, angle: 0, flowLevel: 0, isOpen: false, targetNodes: ["node-c"] },
      ];

      this.steamFlowRate = 0; // positive: Node A -> Node B, negative: Node B -> Node A

      this.trays = [
        { id: "tray-1", label: "TRAY 01", nodeId: "node-a", x: 158, y: 376, w: 76, h: 46, status: "SEALED", color: "#9a63ff", progress: 0, requiredDuration: 6, sterilized: false },
        { id: "tray-2", label: "TRAY 02", nodeId: "node-a", x: 244, y: 376, w: 76, h: 46, status: "SEALED", color: "#b688ff", progress: 0, requiredDuration: 8, sterilized: false },
        { id: "tray-3", label: "TRAY 03", nodeId: "node-b", x: 638, y: 376, w: 76, h: 46, status: "SEALED", color: "#49c9c0", progress: 0, requiredDuration: 7, sterilized: false },
        { id: "tray-4", label: "TRAY 04", nodeId: "node-b", x: 724, y: 376, w: 76, h: 46, status: "SEALED", color: "#ff9c4a", progress: 0, requiredDuration: 9, sterilized: false },
        { id: "tray-5", label: "TRAY 05", nodeId: "node-c", x: 356, y: 428, w: 76, h: 46, status: "SEALED", color: "#fbbf24", progress: 0, requiredDuration: 7, sterilized: false },
        { id: "tray-6", label: "TRAY 06", nodeId: "node-c", x: 528, y: 428, w: 76, h: 46, status: "SEALED", color: "#f97316", progress: 0, requiredDuration: 8, sterilized: false },
      ];

      this.hud = {
        integrity: 100,
        cycle: "01 / 04",
        systemState: "STABLE",
      };
      this.gameState = "PLAYING"; // "PLAYING" | "WIN" | "LOSE"
      this.paused = false;
      this.endReason = "";
      this.currentLevel = 1;
      this.hazardsEnabled = false;
      this.surgesEnabled = false;
      this.bumpersEnabled = false;
      this.shiftTimer = 11; // seconds until next rapid repositioning surge
      this.activeSurgeNode = null;
      this.surgeDuration = 0;
    }

    setPointer(x, y) {
      this.hovered = null;

      this.nodes[2].pressure = 0.5;
      this.nodes[2].pressureDelta = 0;
      this.nodes[2].sealed = true;
      for (const v of this.valves) {
        if (Math.hypot(x - v.x, y - v.y) <= v.r + 6) {
          this.hovered = v.id;
          return;
        }
      }

      for (const t of this.trays) {
        if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) {
          this.hovered = t.id;
          return;
        }
      }

      for (const n of this.nodes) {
        if (Math.hypot(x - n.x, y - n.y) <= n.radius) {
          this.hovered = n.id;
          return;
        }
      }
    }

    handleClick(x, y) {
      this.nodes[2].pressure = 0.5;
      this.nodes[2].pressureDelta = 0;
      this.nodes[2].sealed = true;
      for (const v of this.valves) {
        if (Math.hypot(x - v.x, y - v.y) <= v.r + 6) {
          this.toggleValve(v.id);
          return;
        }
      }

      for (const n of this.nodes) {
        if (Math.hypot(x - n.x, y - n.y) <= n.radius) {
          this.interactNode(n.id);
          return;
        }
      }

      for (const t of this.trays) {
        if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) {
          t.status = t.status === "SEALED" ? "CHECKED" : "SEALED";
          this._showFeedback(`${t.label} · ${t.status}`);
          return;
        }
      }
    }

    toggleValve(valveId, step = 1) {
      const valve = this.valves.find((v) => v.id === valveId);
      if (!valve) return;
      // Cycle valve flow level: 0 = SHUT, 1 = LOW (40%), 2 = HIGH (100%)
      valve.flowLevel = (valve.flowLevel + step + 3) % 3;
      valve.isOpen = valve.flowLevel > 0;
      const pct = valve.flowLevel === 2 ? "HIGH 100%" : valve.flowLevel === 1 ? "LOW 40%" : "SHUT";
      if (this.audio) {
        this.audio.playValveRotate(valve.flowLevel);
        if (valve.flowLevel > 0) this.audio.playSteamRelease(valve.flowLevel === 2 ? 1 : 0.55);
      }
      this._spawnSteamBurst(valve.x, valve.y - valve.r, valve.flowLevel === 2 ? 12 : valve.flowLevel === 1 ? 7 : 3);
      this._showFeedback(`${valve.label} · ${pct}`);
    }

    interactNode(nodeId) {
      const node = this.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      node.sealed = !node.sealed;
      node.pulseTimer = 0.45;
      // Give a responsive nudge: unsealing vents a burst of pressure, sealing stabilizes
      node.pressure = node.sealed
        ? Math.min(0.95, node.pressure + 0.06)
        : Math.max(0.12, node.pressure - 0.1);
      this._spawnSteamBurst(node.x, node.y - node.radius + 6, 8);
      this._showFeedback(`${node.label} ${node.sealed ? "SEALED" : "UNSEALED · PURGING"}`);
    }

    loadLevel(level) {
      this.currentLevel = level === 2 ? 2 : 1;
      this.hazardsEnabled = this.currentLevel === 2;
      this.surgesEnabled = this.currentLevel === 2;
      this.bumpersEnabled = this.currentLevel === 2;
      this.activeSurgeNode = null;
      this.surgeDuration = 0;
      this.shiftTimer = this.currentLevel === 2 ? 9 : 11;
      this.steamFlowRate = 0;
      this.steamPuffs = [];
      this.hud.integrity = 100;
      this.hud.systemState = "STABLE";
      this.gameState = "PLAYING";
      this.endReason = "";

      if (this.currentLevel === 1) {
        // Beginner-friendly Level 1: 2 nodes, 3 basic valves, 4 sealed trays, no hazards
        this.hud.cycle = "LVL 1";
        this.nodes = [
          { id: "node-a", label: "NODE A", x: 270, y: 262, radius: 74, pressure: 0.44, pressureDelta: 0, temp: 128, sealed: true, pulseTimer: 0, accent: "#9a63ff" },
          { id: "node-b", label: "NODE B", x: 690, y: 262, radius: 74, pressure: 0.54, pressureDelta: 0, temp: 133, sealed: true, pulseTimer: 0, accent: "#49c9c0" },
        ];
        this.valves = [
          { id: "valve-left", label: "V-1", keyHint: "1/Q", x: 396, y: 262, r: 22, angle: 0, flowLevel: 0, isOpen: false, targetNodes: ["node-a"] },
          { id: "valve-center", label: "RELIEF", keyHint: "2/W", x: 480, y: 190, r: 20, angle: 0, flowLevel: 0, isOpen: false, targetNodes: ["node-a", "node-b"] },
          { id: "valve-right", label: "V-2", keyHint: "3/E", x: 564, y: 262, r: 22, angle: 0, flowLevel: 0, isOpen: false, targetNodes: ["node-b"] },
        ];
        this.trays = [
          { id: "tray-1", label: "TRAY 01", nodeId: "node-a", x: 184, y: 376, w: 78, h: 46, status: "SEALED", color: "#9a63ff", progress: 0, requiredDuration: 5, sterilized: false },
          { id: "tray-2", label: "TRAY 02", nodeId: "node-a", x: 276, y: 376, w: 78, h: 46, status: "SEALED", color: "#b688ff", progress: 0, requiredDuration: 6, sterilized: false },
          { id: "tray-3", label: "TRAY 03", nodeId: "node-b", x: 604, y: 376, w: 78, h: 46, status: "SEALED", color: "#49c9c0", progress: 0, requiredDuration: 5, sterilized: false },
          { id: "tray-4", label: "TRAY 04", nodeId: "node-b", x: 696, y: 376, w: 78, h: 46, status: "SEALED", color: "#ff9c4a", progress: 0, requiredDuration: 7, sterilized: false },
        ];
        this._showFeedback("LEVEL 1: BEGINNER · NO HAZARDS");
      } else {
        // Full Multi-Node Level 2: 3 nodes, 4 valves, 6 trays, active hazards & surges
        this.hud.cycle = "LVL 2";
        this.nodes = [
          { id: "node-a", label: "NODE A", x: 240, y: 256, radius: 70, pressure: 0.44, pressureDelta: 0, temp: 128, sealed: true, pulseTimer: 0, accent: "#9a63ff" },
          { id: "node-b", label: "NODE B", x: 720, y: 256, radius: 70, pressure: 0.56, pressureDelta: 0, temp: 134, sealed: true, pulseTimer: 0, accent: "#49c9c0" },
          { id: "node-c", label: "NODE C", x: 480, y: 356, radius: 56, pressure: 0.5, pressureDelta: 0, temp: 131, sealed: true, pulseTimer: 0, accent: "#ff9c4a" },
        ];
        this.valves = [
          { id: "valve-left", label: "V-1", keyHint: "1/Q", x: 376, y: 256, r: 21, angle: 0, flowLevel: 0, isOpen: false, targetNodes: ["node-a"] },
          { id: "valve-center", label: "RELIEF", keyHint: "2/W", x: 480, y: 186, r: 19, angle: 0, flowLevel: 0, isOpen: false, targetNodes: ["node-a", "node-b", "node-c"] },
          { id: "valve-right", label: "V-2", keyHint: "3/E", x: 584, y: 256, r: 21, angle: 0, flowLevel: 0, isOpen: false, targetNodes: ["node-b"] },
          { id: "valve-bottom", label: "V-3", keyHint: "4/S", x: 480, y: 294, r: 18, angle: 0, flowLevel: 0, isOpen: false, targetNodes: ["node-c"] },
        ];
        this.trays = [
          { id: "tray-1", label: "TRAY 01", nodeId: "node-a", x: 158, y: 376, w: 76, h: 46, status: "SEALED", color: "#9a63ff", progress: 0, requiredDuration: 9, sterilized: false },
          { id: "tray-2", label: "TRAY 02", nodeId: "node-a", x: 244, y: 376, w: 76, h: 46, status: "SEALED", color: "#b688ff", progress: 0, requiredDuration: 11, sterilized: false },
          { id: "tray-3", label: "TRAY 03", nodeId: "node-b", x: 638, y: 376, w: 76, h: 46, status: "SEALED", color: "#49c9c0", progress: 0, requiredDuration: 10, sterilized: false },
          { id: "tray-4", label: "TRAY 04", nodeId: "node-b", x: 724, y: 376, w: 76, h: 46, status: "SEALED", color: "#ff9c4a", progress: 0, requiredDuration: 12, sterilized: false },
          { id: "tray-5", label: "TRAY 05", nodeId: "node-c", x: 356, y: 428, w: 76, h: 46, status: "SEALED", color: "#fbbf24", progress: 0, requiredDuration: 11, sterilized: false },
          { id: "tray-6", label: "TRAY 06", nodeId: "node-c", x: 528, y: 428, w: 76, h: 46, status: "SEALED", color: "#f97316", progress: 0, requiredDuration: 13, sterilized: false },
        ];
        this._showFeedback("LEVEL 2: ADVANCED · BUMPERS & HAZARDS");
      }
    }

    reset() {
      this.loadLevel(this.currentLevel);
    }

    _spawnSteamBurst(x, y, count) {
      for (let i = 0; i < count; i++) {
        if (this.steamPuffs.length >= 60) {
          this.steamPuffs.shift();
        }
        this.steamPuffs.push({
          x: x + (Math.random() - 0.5) * 16,
          y: y + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 28,
          vy: -32 - Math.random() * 44,
          r: 4 + Math.random() * 8,
          life: 0,
          maxLife: 0.7 + Math.random() * 0.5,
        });
      }
    }

    _showFeedback(text) {
      this.feedbackText = text;
      this.feedbackTimer = 1.6;
    }

    update(dt) {
      this.time += dt;

      if (this.feedbackTimer > 0) {
        this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
      }

      if (this.gameState !== "PLAYING") {
        // Keep ambient steam puffs fading cleanly on end screen
        for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
          const p = this.steamPuffs[i];
          p.life += dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.r += 14 * dt;
          if (p.life >= p.maxLife) this.steamPuffs.splice(i, 1);
        }
        return;
      }

      // Rapid repositioning event cycle (active in Level 2+)
      if (this.surgesEnabled) {
        if (this.surgeDuration > 0) {
          this.surgeDuration = Math.max(0, this.surgeDuration - dt);
          if (this.surgeDuration === 0) {
            this.activeSurgeNode = null;
          }
        } else {
          this.shiftTimer -= dt;
          if (this.shiftTimer <= 0) {
            const target = this.nodes[Math.floor(Math.random() * this.nodes.length)];
            this.activeSurgeNode = target.id;
            this.surgeDuration = 5.5;
            this.shiftTimer = 12;
            target.pulseTimer = 0.6;
            this._showFeedback(`SURGE ON ${target.label}! REPOSITION VALVES`);
          }
        }
      }

      // Passive pressure buildup vs valve venting & cross-node steam transfer
      const flowMultipliers = [0, 0.4, 1.0];
      const vLeft = this.valves[0];
      const vRelief = this.valves[1];
      const vRight = this.valves[2];

      const venting = { "node-a": 0, "node-b": 0 };
      this.nodes[2].pressure = 0.5;
      this.nodes[2].pressureDelta = 0;
      this.nodes[2].sealed = true;
      for (const v of this.valves) {
        const targetFactor = flowMultipliers[v.flowLevel];
        const spinSpeed = v.flowLevel === 2 ? 4.2 : v.flowLevel === 1 ? 1.8 : v.id === this.hovered ? 0.9 : 0.04;
        v.angle += dt * spinSpeed;
        if (targetFactor > 0) {
          for (const nid of v.targetNodes) {
            venting[nid] += (v.id === "valve-center" ? 0.055 : 0.045) * targetFactor;
          }
          if (Math.random() < dt * 14 * targetFactor) {
            this._spawnSteamBurst(v.x, v.y - v.r + 2, 1);
          }
        }
      }

      // Cross-node equalization flow between all 3 connected nodes
      const bridgeFactor = Math.min(flowMultipliers[vLeft.flowLevel], flowMultipliers[vRight.flowLevel]);
      const reliefBoost = flowMultipliers[vRelief.flowLevel] * 0.35;
      const effectiveBridge = Math.min(1.2, bridgeFactor + reliefBoost);
      const diffAB = this.nodes[0].pressure - this.nodes[1].pressure;
      this.steamFlowRate = diffAB * effectiveBridge * 0.42;

      this.nodes[0].pressure -= this.steamFlowRate * dt;
      this.nodes[1].pressure += this.steamFlowRate * dt;

      const vBottom = this.valves[3];
      if (vBottom && vBottom.flowLevel > 0) {
        const cFlow = flowMultipliers[vBottom.flowLevel] * 0.25;
        const avgAB = (this.nodes[0].pressure + this.nodes[1].pressure) * 0.5;
        const transferC = (avgAB - this.nodes[2].pressure) * cFlow;
        this.nodes[2].pressure += transferC * dt;
        this.nodes[0].pressure -= transferC * 0.5 * dt;
        this.nodes[1].pressure -= transferC * 0.5 * dt;
      }

      let maxPressure = 0;
      let minPressure = 1;
      for (const n of this.nodes) {
        const prev = n.pressure;
        const surgeBoost = this.activeSurgeNode === n.id ? 0.055 : 0;
        const buildup = (n.sealed ? 0.032 : -0.055) + surgeBoost;
        const delta = buildup - venting[n.id];
        n.pressure = Math.max(0.08, Math.min(0.98, n.pressure + delta * dt));
        n.pressureDelta = dt > 0 ? ((n.pressure - prev) / dt) * 100 : 0; // PSI/sec
        n.temp = Math.round(105 + n.pressure * 68);
        if (n.pulseTimer > 0) {
          n.pulseTimer = Math.max(0, n.pulseTimer - dt);
        }
        if (n.pressure > maxPressure) maxPressure = n.pressure;
        if (n.pressure < minPressure) minPressure = n.pressure;
      }

      if (maxPressure > 0.9 || minPressure < 0.12) {
        this.hud.systemState = "CRITICAL";
        this.hud.integrity = Math.max(0, this.hud.integrity - dt * 18);
      } else if (maxPressure > this.pressureLimits.maxSafe) {
        this.hud.systemState = "HIGH PSI";
        this.hud.integrity = Math.max(0, this.hud.integrity - dt * 6);
      } else if (minPressure < this.pressureLimits.minSafe) {
        this.hud.systemState = "LOW PSI";
        this.hud.integrity = Math.max(0, this.hud.integrity - dt * 4);
      } else {
        this.hud.systemState = "STABLE";
        this.hud.integrity = Math.min(100, this.hud.integrity + dt * 2.5);
      }

      // Check lose conditions
      if (maxPressure >= 0.96) {
        this.gameState = "LOSE";
        this.endReason = "Overpressure rupture — pressure exceeded 96 PSI.";
        if (this.audio) this.audio.playFailure();
        return;
      }
      if (this.hud.integrity <= 0) {
        this.gameState = "LOSE";
        this.endReason = "Chamber integrity lost — objective failed.";
        if (this.audio) this.audio.playFailure();
        return;
      }

      // Update tray sterilization progress when parent node maintains safe pressure while sealed
      for (const t of this.trays) {
        if (t.sterilized) continue;
        const parent = this.nodes.find((n) => n.id === t.nodeId);
        const inRange =
          parent &&
          parent.sealed &&
          parent.pressure >= this.pressureLimits.minSafe &&
          parent.pressure <= this.pressureLimits.maxSafe;

        if (inRange) {
          t.progress = Math.min(1, t.progress + dt / t.requiredDuration);
          if (t.progress >= 1) {
            t.sterilized = true;
            t.status = "STERILE";
            if (this.audio) this.audio.playSterilized();
            this._showFeedback(`${t.label} STERILIZED!`);
            this._spawnSteamBurst(t.x + t.w * 0.5, t.y, 10);
          } else {
            t.status = "ACTIVE";
          }
        } else {
          t.status = "HOLD";
          t.progress = Math.max(0, t.progress - dt * 0.04);
        }
      }
      // Check win condition: all trays sterilized safely
      if (this.trays.every((t) => t.sterilized)) {
        this.gameState = "WIN";
        this.endReason = `All ${this.trays.length} trays sterilized safely!`;
        if (this.audio) this.audio.playVictory();
        return;
      }

      for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
        const p = this.steamPuffs[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += 14 * dt;
        if (p.life >= p.maxLife) {
          this.steamPuffs.splice(i, 1);
        }
      }
    }

    render(ctx) {
      this._drawPipes(ctx);
      this._drawCenterManifold(ctx);
      this._drawNodes(ctx);
      this._drawValves(ctx);
      this._drawSteamPuffs(ctx);
      this._drawTrays(ctx);
      this._drawFeedbackToast(ctx);
    }

    _drawSteamPuffs(ctx) {
      ctx.save();
      for (const p of this.steamPuffs) {
        const alpha = (1 - p.life / p.maxLife) * 0.42;
        ctx.fillStyle = `rgba(210, 228, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawFeedbackToast(ctx) {
      if (this.feedbackTimer <= 0 || !this.feedbackText) return;
      const alpha = Math.min(1, this.feedbackTimer * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      const w = 240;
      const h = 26;
      const x = (this.width - w) * 0.5;
      const y = 70;
      ctx.fillStyle = "rgba(18, 22, 36, 0.9)";
      ctx.strokeStyle = "#7dd3fc";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#eef1f7";
      ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.feedbackText, this.width * 0.5, y + h * 0.5);
      ctx.restore();
    }

    _drawPipes(ctx) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const paths = [
        // Main horizontal conduit between Node A and Node B
        [
          [240, 256],
          [720, 256],
        ],
        // Center relief riser
        [
          [480, 256],
          [480, 186],
        ],
        // Lower conduit to Node C
        [
          [480, 256],
          [480, 356],
        ],
        // Drop feeds to tray racks
        [
          [196, 322],
          [196, 376],
        ],
        [
          [282, 322],
          [282, 376],
        ],
        [
          [676, 322],
          [676, 376],
        ],
        [
          [762, 322],
          [762, 376],
        ],
        // Node C feeds to Tray 05 & 06
        [
          [424, 386],
          [394, 428],
        ],
        [
          [536, 386],
          [566, 428],
        ],
      ];

      // Outer iron casing
      ctx.strokeStyle = "#1c202e";
      ctx.lineWidth = 16;
      for (const p of paths) {
        ctx.beginPath();
        ctx.moveTo(p[0][0], p[0][1]);
        ctx.lineTo(p[1][0], p[1][1]);
        ctx.stroke();
      }

      // Inner metallic highlight
      ctx.strokeStyle = "#48516b";
      ctx.lineWidth = 8;
      for (const p of paths) {
        ctx.beginPath();
        ctx.moveTo(p[0][0], p[0][1]);
        ctx.lineTo(p[1][0], p[1][1]);
        ctx.stroke();
      }

      // Animated steam seam pulse reflecting actual flow direction & speed
      const flowMag = Math.abs(this.steamFlowRate);
      const flowDir = this.steamFlowRate >= 0 ? 1 : -1;
      const pulse = 0.22 + Math.min(0.65, flowMag * 2.2) + 0.1 * Math.sin(this.time * 2.4);
      ctx.strokeStyle = flowMag > 0.02 ? `rgba(120, 230, 255, ${pulse})` : `rgba(180, 215, 255, 0.2)`;
      ctx.lineWidth = flowMag > 0.02 ? 3 : 2;
      ctx.setLineDash([8, 12]);
      ctx.lineDashOffset = -this.time * (20 + flowMag * 180) * flowDir;
      for (const p of paths) {
        ctx.beginPath();
        ctx.moveTo(p[0][0], p[0][1]);
        ctx.lineTo(p[1][0], p[1][1]);
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawCenterManifold(ctx) {
      const cx = 480;
      const cy = 262;
      ctx.save();
      ctx.translate(cx, cy);

      ctx.fillStyle = "#1c2030";
      ctx.strokeStyle = "#5a6380";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-28, -28, 56, 56, 10);
      ctx.fill();
      ctx.stroke();

      // Core indicator
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 3);
      ctx.fillStyle = `rgba(255, 156, 74, ${0.45 + pulse * 0.45})`;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#b8c2db";
      ctx.font = "600 9px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("STEAM", 0, 42);

      ctx.restore();
    }

    _drawNodes(ctx) {
      for (const n of this.nodes) {
        const isHovered = this.hovered === n.id;
        ctx.save();
        ctx.translate(n.x, n.y);

        // Soft ambient glow behind node
        const glow = ctx.createRadialGradient(0, 0, 18, 0, 0, n.radius + 34);
        glow.addColorStop(0, `${n.accent}44`);
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, n.radius + 34, 0, Math.PI * 2);
        ctx.fill();

        // Outer steel bezel
        ctx.beginPath();
        ctx.arc(0, 0, n.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#171b27";
        ctx.fill();
        ctx.lineWidth = isHovered ? 5 : 4;
        ctx.strokeStyle = isHovered ? "#eef1f7" : "#555f7d";
        ctx.stroke();

        // Rivets around bezel
        ctx.fillStyle = "#8a94b0";
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * (n.radius - 8), Math.sin(a) * (n.radius - 8), 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Inner glass chamber
        const glass = ctx.createRadialGradient(-10, -14, 6, 0, 0, n.radius - 18);
        glass.addColorStop(0, "#2c2848");
        glass.addColorStop(0.6, "#131624");
        glass.addColorStop(1, "#090b12");
        ctx.beginPath();
        ctx.arc(0, 0, n.radius - 18, 0, Math.PI * 2);
        ctx.fillStyle = glass;
        ctx.fill();

        // Geode core crystal inside chamber
        const pulse = 0.8 + 0.2 * Math.sin(this.time * 2.2 + n.x);
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(18, -4);
        ctx.lineTo(11, 20);
        ctx.lineTo(-14, 18);
        ctx.lineTo(-20, -6);
        ctx.closePath();
        ctx.fillStyle = n.accent;
        ctx.globalAlpha = 0.45 + pulse * 0.25;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "#f2edff";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Pressure arc gauge around the chamber with safe limit ticks
        const startAngle = Math.PI * 0.75;
        const sweep = Math.PI * 1.5;
        const isHigh = n.pressure > this.pressureLimits.maxSafe;
        const isLow = n.pressure < this.pressureLimits.minSafe;
        const gaugeColor = isHigh ? "#ff6b6b" : isLow ? "#fbbf24" : n.accent;

        ctx.beginPath();
        ctx.arc(0, 0, n.radius - 12, startAngle, startAngle + sweep);
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.lineWidth = 4;
        ctx.stroke();

        // Safe zone arc highlight
        ctx.beginPath();
        ctx.arc(
          0,
          0,
          n.radius - 12,
          startAngle + sweep * this.pressureLimits.minSafe,
          startAngle + sweep * this.pressureLimits.maxSafe
        );
        ctx.strokeStyle = "rgba(94, 234, 212, 0.25)";
        ctx.lineWidth = 6;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, n.radius - 12, startAngle, startAngle + sweep * n.pressure);
        ctx.strokeStyle = gaugeColor;
        ctx.lineWidth = 4;
        ctx.stroke();

        // Warning pulse ring when outside safe limits
        if (isHigh || isLow) {
          const warnPulse = 0.35 + 0.4 * Math.sin(this.time * 8);
          ctx.beginPath();
          ctx.arc(0, 0, n.radius + 5, 0, Math.PI * 2);
          ctx.strokeStyle = isHigh ? `rgba(255, 107, 107, ${warnPulse})` : `rgba(251, 191, 36, ${warnPulse})`;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        // Node label plate above
        ctx.fillStyle = "#121521";
        ctx.strokeStyle = "#48516b";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-42, -n.radius - 26, 84, 20, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#eef1f7";
        ctx.font = "700 11px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(n.label, 0, -n.radius - 16);

        // Temperature & PSI readout inside lower rim
        ctx.fillStyle = "#cdd6eb";
        ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(`${Math.round(n.pressure * 100)} PSI · ${n.temp}°C`, 0, n.radius + 16);

        ctx.restore();
      }
    }

    _drawValves(ctx) {
      this.nodes[2].pressure = 0.5;
      this.nodes[2].pressureDelta = 0;
      this.nodes[2].sealed = true;
      for (const v of this.valves) {
        const isHovered = this.hovered === v.id;
        ctx.save();
        ctx.translate(v.x, v.y);

        // Mounting plate
        ctx.fillStyle = "#1a1e2b";
        ctx.strokeStyle = isHovered ? "#ffe0a3" : "#4e5875";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, v.r + 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Rotary wheel
        ctx.save();
        ctx.rotate(v.angle);
        ctx.strokeStyle = isHovered ? "#ff8c66" : "#c74e3c";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, v.r - 3, 0, Math.PI * 2);
        ctx.stroke();

        // Spokes
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * (v.r - 3), Math.sin(a) * (v.r - 3));
          ctx.stroke();
        }

        // Center nut
        ctx.fillStyle = "#d9c29c";
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Valve label + state badge
        const stateText = v.flowLevel === 2 ? "HIGH 100%" : v.flowLevel === 1 ? "LOW 40%" : "SHUT";
        const stateColor = v.flowLevel === 2 ? "#5eead4" : v.flowLevel === 1 ? "#fbbf24" : "#8e99b5";
        ctx.fillStyle = v.isOpen ? stateColor : isHovered ? "#fff1d6" : "#aeb8d4";
        ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "center";
        ctx.fillText(`${v.label} [${v.keyHint}]`, 0, v.r + 16);

        ctx.fillStyle = stateColor;
        ctx.font = "600 8px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(stateText, 0, v.r + 27);

        ctx.restore();
      }
    }

    _drawTrays(ctx) {
      for (const t of this.trays) {
        const isHovered = this.hovered === t.id;
        ctx.save();

        // Steel containment tray
        ctx.fillStyle = "#161a26";
        ctx.strokeStyle = isHovered ? "#eef1f7" : "#495370";
        ctx.lineWidth = isHovered ? 2.5 : 2;
        ctx.beginPath();
        ctx.roundRect(t.x, t.y, t.w, t.h, 6);
        ctx.fill();
        ctx.stroke();

        // Glass window slot
        ctx.fillStyle = "#0d1018";
        ctx.beginPath();
        ctx.roundRect(t.x + 8, t.y + 8, t.w - 16, 20, 3);
        ctx.fill();

        // Specimen shard inside sealed tray
        ctx.fillStyle = t.color;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.moveTo(t.x + t.w * 0.5 - 12, t.y + 22);
        ctx.lineTo(t.x + t.w * 0.5 - 2, t.y + 12);
        ctx.lineTo(t.x + t.w * 0.5 + 11, t.y + 16);
        ctx.lineTo(t.x + t.w * 0.5 + 6, t.y + 24);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;

        // Corner seal latches
        ctx.fillStyle = "#7a85a3";
        ctx.fillRect(t.x + 3, t.y + 3, 5, 5);
        ctx.fillRect(t.x + t.w - 8, t.y + 3, 5, 5);

        // Status LED
        ctx.fillStyle = t.sterilized ? "#5eead4" : t.status === "ACTIVE" ? "#fbbf24" : "#ff6b6b";
        ctx.beginPath();
        ctx.arc(t.x + 12, t.y + 37, 3, 0, Math.PI * 2);
        ctx.fill();

        // Sterilization progress bar along bottom edge of tray
        ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
        ctx.fillRect(t.x + 8, t.y + t.h - 4, t.w - 16, 2.5);
        ctx.fillStyle = t.sterilized ? "#5eead4" : t.color;
        ctx.fillRect(t.x + 8, t.y + t.h - 4, (t.w - 16) * t.progress, 2.5);

        // Label
        ctx.fillStyle = t.sterilized ? "#5eead4" : "#dce2f0";
        ctx.font = "700 9px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        const trayText = t.sterilized ? "STERILE" : `${Math.round(t.progress * 100)}%`;
        ctx.fillText(trayText, t.x + 20, t.y + 37);

        ctx.restore();
      }
    }

    _drawTopHUD(ctx) {
      const barY = 16;
      const barH = 44;
      const pad = 20;

      ctx.save();
      ctx.fillStyle = "rgba(12, 15, 24, 0.82)";
      ctx.strokeStyle = "rgba(120, 134, 175, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(pad, barY, this.width - pad * 2, barH, 8);
      ctx.fill();
      ctx.stroke();

      const items = [
        { label: "NODE A", value: `${Math.round(this.nodes[0].pressure * 100)} PSI`, color: "#9a63ff" },
        { label: "NODE B", value: `${Math.round(this.nodes[1].pressure * 100)} PSI`, color: "#49c9c0" },
        { label: "INTEGRITY", value: `${this.hud.integrity}%`, color: "#7dd3fc" },
        { label: "CYCLE", value: this.hud.cycle, color: "#eef1f7" },
        { label: "STATUS", value: this.hud.systemState, color: "#5eead4" },
      ];

      const colW = (this.width - pad * 2) / items.length;
      items.forEach((item, i) => {
        const cx = pad + colW * i + colW * 0.5;
        ctx.textAlign = "center";
        ctx.fillStyle = "#8e99b5";
        ctx.font = "600 9px system-ui, -apple-system, sans-serif";
        ctx.fillText(item.label, cx, barY + 16);

        ctx.fillStyle = item.color;
        ctx.font = "700 13px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(item.value, cx, barY + 33);
      });

      ctx.restore();
    }

    _drawBottomBar(ctx) {
      const barW = 720;
      const barH = 32;
      const x = (this.width - barW) * 0.5;
      const y = this.height - 46;

      ctx.save();
      ctx.fillStyle = "rgba(12, 15, 24, 0.8)";
      ctx.strokeStyle = "rgba(120, 134, 175, 0.3)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#cfd6e8";
      ctx.font = "500 11.5px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        "Click or Keys:  [1/Q] V-1  ·  [2/W/Space] RELIEF  ·  [3/E] V-2  ·  [A/←] Node A  ·  [D/→] Node B  ·  [R] Reset",
        this.width * 0.5,
        y + barH * 0.5
      );
      ctx.restore();
    }
  }

  window.GameLayout = GameLayout;
})();
