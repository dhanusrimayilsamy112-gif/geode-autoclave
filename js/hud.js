(() => {
  "use strict";

  class GameHUD {
    constructor(width, height) {
      this.width = width;
      this.height = height;
    }

    render(ctx, layout) {
      this._drawTopPanel(ctx, layout);
      this._drawInstructionBar(ctx);
      if (layout.paused && layout.gameState === "PLAYING") {
        this._drawPauseOverlay(ctx);
      }
      if (layout.gameState !== "PLAYING") {
        this._drawEndOverlay(ctx, layout);
      }
    }

    _drawPauseOverlay(ctx) {
      ctx.save();
      ctx.fillStyle = "rgba(4, 6, 12, 0.65)";
      ctx.fillRect(0, 0, this.width, this.height);

      const cardW = 340;
      const cardH = 140;
      const x = (this.width - cardW) * 0.5;
      const y = (this.height - cardH) * 0.5;

      ctx.fillStyle = "rgba(14, 18, 30, 0.96)";
      ctx.strokeStyle = "#9b6dff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, cardW, cardH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#eef1f7";
      ctx.font = "800 24px system-ui, -apple-system, sans-serif";
      ctx.fillText("PAUSED", this.width * 0.5, y + 50);

      ctx.fillStyle = "#b8c2db";
      ctx.font = "500 13px system-ui, -apple-system, sans-serif";
      ctx.fillText("Press [P], [Esc], or click Resume", this.width * 0.5, y + 92);
      ctx.restore();
    }

    _drawEndOverlay(ctx, layout) {
      const isWin = layout.gameState === "WIN";
      const isLevel1Win = isWin && layout.currentLevel === 1;
      const accent = isWin ? "#5eead4" : "#ff6b6b";

      ctx.save();
      ctx.fillStyle = "rgba(4, 6, 12, 0.78)";
      ctx.fillRect(0, 0, this.width, this.height);

      const cardW = 460;
      const cardH = 212;
      const x = (this.width - cardW) * 0.5;
      const y = (this.height - cardH) * 0.5;

      ctx.fillStyle = "rgba(14, 18, 30, 0.96)";
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(x, y, cardW, cardH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const title = isLevel1Win
        ? "LEVEL 1 COMPLETE"
        : isWin
        ? "ALL LEVELS COMPLETE!"
        : `LEVEL ${layout.currentLevel} FAILED`;

      ctx.fillStyle = accent;
      ctx.font = "800 26px system-ui, -apple-system, sans-serif";
      ctx.fillText(title, this.width * 0.5, y + 52);

      ctx.fillStyle = "#e2e8f5";
      ctx.font = "500 14px system-ui, -apple-system, sans-serif";
      ctx.fillText(layout.endReason, this.width * 0.5, y + 92);

      ctx.fillStyle = "#b8c2db";
      ctx.font = "600 12px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(`INTEGRITY REMAINING: ${Math.round(layout.hud.integrity)}%`, this.width * 0.5, y + 124);

      const primaryPrompt = isLevel1Win
        ? "[ENTER / CLICK] NEXT: LEVEL 2   ·   [R] REPLAY"
        : isWin
        ? "[ENTER / CLICK] PLAY AGAIN   ·   [R] RESTART LVL 2"
        : `[R / CLICK] RESTART LEVEL ${layout.currentLevel}`;

      ctx.fillStyle = accent;
      ctx.font = "700 12px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(primaryPrompt, this.width * 0.5, y + 166);

      ctx.restore();
    }

    _drawTopPanel(ctx, layout) {
      const pad = 18;
      const y = 12;
      const h = 62;
      const totalW = this.width - pad * 2;

      ctx.save();
      ctx.fillStyle = "rgba(10, 13, 22, 0.88)";
      ctx.strokeStyle = "rgba(125, 140, 185, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(pad, y, totalW, h, 8);
      ctx.fill();
      ctx.stroke();

      // Section 1: Pressure Levels (left, 3 nodes)
      const pX = pad + 12;
      this._drawPressureBar(ctx, layout.nodes[0], layout.pressureLimits, pX, y + 6, 128);
      this._drawPressureBar(ctx, layout.nodes[1], layout.pressureLimits, pX, y + 24, 128);
      if (layout.nodes[2]) {
        this._drawPressureBar(ctx, layout.nodes[2], layout.pressureLimits, pX, y + 42, 128);
      }

      // Divider
      this._drawDivider(ctx, pad + 196, y + 10, h - 20);

      // Section 2: Tray Sterilization Status (center-left, up to 6 trays in 2 rows)
      const tX = pad + 208;
      ctx.fillStyle = "#8e99b5";
      ctx.font = "700 9px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("TRAY STERILIZATION", tX, y + 12);

      const chipW = 70;
      const chipH = 18;
      layout.trays.forEach((t, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const cx = tX + col * (chipW + 6);
        const cy = y + 20 + row * (chipH + 4);
        const done = t.sterilized;
        const active = t.status === "ACTIVE";
        ctx.fillStyle = done
          ? "rgba(73, 201, 192, 0.22)"
          : active
          ? "rgba(251, 191, 36, 0.14)"
          : "rgba(42, 48, 68, 0.65)";
        ctx.strokeStyle = done ? "#5eead4" : active ? "#fbbf24" : "#4b5575";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(cx, cy, chipW, chipH, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = done ? "#5eead4" : active ? "#fbbf24" : "#b8c2db";
        ctx.font = "700 8.5px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "center";
        const label = done ? "STERILE" : `${Math.round(t.progress * 100)}%`;
        ctx.fillText(`T${i + 1}:${label}`, cx + chipW * 0.5, cy + chipH * 0.5 + 0.5);
      });

      // Divider
      this._drawDivider(ctx, pad + 444, y + 10, h - 20);

      // Section 3: Valves Status (right, 4 valves)
      const vX = pad + 456;
      ctx.fillStyle = "#8e99b5";
      ctx.font = "700 9px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("VALVES STATUS", vX, y + 12);

      const vChipW = 68;
      const vChipH = 22;
      layout.valves.forEach((v, i) => {
        const vx = vX + i * (vChipW + 6);
        const vy = y + 26;
        const levelColor = v.flowLevel === 2 ? "#5eead4" : v.flowLevel === 1 ? "#fbbf24" : "#e3a69d";
        const bgColor =
          v.flowLevel === 2
            ? "rgba(94, 234, 212, 0.18)"
            : v.flowLevel === 1
            ? "rgba(251, 191, 36, 0.16)"
            : "rgba(199, 78, 60, 0.14)";
        const borderColor = v.flowLevel === 2 ? "#5eead4" : v.flowLevel === 1 ? "#fbbf24" : "#a85a4f";
        ctx.fillStyle = bgColor;
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(vx, vy, vChipW, vChipH, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = levelColor;
        ctx.font = "700 8.5px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "center";
        const shortLabel = v.id === "valve-center" ? "RLF" : v.label;
        const stateText = v.flowLevel === 2 ? "100%" : v.flowLevel === 1 ? "40%" : "SHUT";
        ctx.fillText(`${shortLabel}:${stateText}`, vx + vChipW * 0.5, vy + vChipH * 0.5 + 0.5);
      });

      // Overall System State pill (far right)
      const sX = pad + totalW - 86;
      const stateColor =
        layout.hud.systemState === "HIGH PSI"
          ? "#ff6b6b"
          : layout.hud.systemState === "LOW PSI"
          ? "#fbbf24"
          : "#5eead4";
      ctx.fillStyle = "rgba(20, 24, 38, 0.9)";
      ctx.strokeStyle = stateColor;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(sX, y + 16, 74, 30, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = stateColor;
      ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.fillText(layout.hud.systemState, sX + 37, y + 31);

      ctx.restore();
    }

    _drawPressureBar(ctx, node, limits, x, y, barW) {
      const psi = Math.round(node.pressure * 100);
      const isHigh = node.pressure > limits.maxSafe;
      const isLow = node.pressure < limits.minSafe;
      const fillColor = isHigh ? "#ff6b6b" : isLow ? "#fbbf24" : node.accent;

      ctx.fillStyle = "#b8c2db";
      ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(node.label, x, y + 6);

      const trackX = x + 48;
      const trackW = barW - 48;
      ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
      ctx.beginPath();
      ctx.roundRect(trackX, y + 1, trackW, 10, 3);
      ctx.fill();

      // Safe zone band highlight
      const minX = trackX + trackW * limits.minSafe;
      const maxX = trackX + trackW * limits.maxSafe;
      ctx.fillStyle = "rgba(94, 234, 212, 0.16)";
      ctx.fillRect(minX, y + 1, maxX - minX, 10);

      // Current pressure fill
      ctx.fillStyle = fillColor;
      ctx.beginPath();
      ctx.roundRect(trackX, y + 1, Math.max(4, trackW * node.pressure), 10, 3);
      ctx.fill();

      // Min / Max safe limit markers
      ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
      ctx.fillRect(minX - 0.5, y - 1, 1.5, 14);
      ctx.fillRect(maxX - 0.5, y - 1, 1.5, 14);

      const arrow = node.pressureDelta > 0.4 ? "▲" : node.pressureDelta < -0.4 ? "▼" : "•";
      ctx.fillStyle = isHigh ? "#ff6b6b" : isLow ? "#fbbf24" : "#eef1f7";
      ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "left";
      ctx.fillText(`${psi}${arrow}`, trackX + trackW + 6, y + 6);
    }

    _drawDivider(ctx, x, y, h) {
      ctx.strokeStyle = "rgba(125, 140, 185, 0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + h);
      ctx.stroke();
    }

    _drawInstructionBar(ctx) {
      const barW = 820;
      const barH = 34;
      const x = (this.width - barW) * 0.5;
      const y = this.height - 46;

      ctx.save();
      ctx.fillStyle = "rgba(10, 13, 22, 0.85)";
      ctx.strokeStyle = "rgba(125, 140, 185, 0.3)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#d5dcef";
      ctx.font = "500 11.5px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        "Goal: Keep pressure in the green safe zone (25–78 PSI) until all trays reach STERILE  |  Click valves or press [1–4]  |  [P] Pause  ·  [R] Restart  ·  [L] Level",
        this.width * 0.5,
        y + barH * 0.5
      );
      ctx.restore();
    }
  }

  window.GameHUD = GameHUD;
})();
