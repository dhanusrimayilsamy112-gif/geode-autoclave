(() => {
  "use strict";

  class ResonantShards {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.time = 0;
      this.pointerX = -999;
      this.pointerY = -999;
      this.hovered = null;
      this.shockwaves = [];

      this.shards = [
        { id: "shard-left", label: "RESONANT", x: 112, y: 205, radius: 34, angle: 0.35, targetNode: "node-a", charge: 0, cooldown: 0 },
        { id: "shard-top", label: "RESONANT", x: 356, y: 126, radius: 30, angle: 1.45, targetNode: "node-a", charge: 0, cooldown: 0 },
        { id: "shard-right", label: "RESONANT", x: 848, y: 205, radius: 34, angle: -0.35, targetNode: "node-b", charge: 0, cooldown: 0 },
      ];
    }

    setPointer(x, y) {
      this.pointerX = x;
      this.pointerY = y;
      this.hovered = null;
      if (!this.enabled) return;
      for (const s of this.shards) {
        if (Math.hypot(x - s.x, y - s.y) <= s.radius) {
          this.hovered = s.id;
          return;
        }
      }
    }

    handleClick(x, y, layout) {
      if (!this.enabled) return false;
      for (const s of this.shards) {
        if (Math.hypot(x - s.x, y - s.y) <= s.radius) {
          this._triggerDischarge(s, layout, 12, 0.12);
          return true;
        }
      }
      return false;
    }

    _triggerDischarge(shard, layout, integrityDamage, pressureSpike) {
      if (layout.gameState !== "PLAYING") return;
      shard.charge = 1;
      shard.cooldown = 1.2;

      layout.hud.integrity = Math.max(0, layout.hud.integrity - integrityDamage);
      const target = layout.nodes.find((n) => n.id === shard.targetNode);
      if (target) {
        target.pressure = Math.min(0.98, target.pressure + pressureSpike);
        target.pulseTimer = 0.5;
      }
      if (layout.audio) layout.audio.playCrystalResonance();
      layout._showFeedback("RESONANCE SPIKE! AVOID SHARDS");

      this.shockwaves.push({
        x: shard.x,
        y: shard.y,
        r: 10,
        maxR: 110,
        life: 0,
        maxLife: 0.55,
      });
    }

    update(dt, layout) {
      this.time += dt;
      this.enabled = layout.hazardsEnabled !== false;
      if (!this.enabled) {
        this.hovered = null;
        this.shockwaves = [];
        return;
      }

      for (const s of this.shards) {
        if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);

        const dist = Math.hypot(this.pointerX - s.x, this.pointerY - s.y);
        const near = dist <= s.radius + 32;

        if (near && layout.gameState === "PLAYING") {
          s.charge = Math.min(1, s.charge + dt * 1.4);
          // Continuous proximity hazard drain
          layout.hud.integrity = Math.max(0, layout.hud.integrity - dt * 5);
          if (s.charge >= 1 && s.cooldown <= 0) {
            this._triggerDischarge(s, layout, 8, 0.08);
          }
        } else {
          s.charge = Math.max(0, s.charge - dt * 0.9);
        }
      }

      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const w = this.shockwaves[i];
        w.life += dt;
        w.r = 10 + (w.maxR - 10) * (w.life / w.maxLife);
        if (w.life >= w.maxLife) this.shockwaves.splice(i, 1);
      }
    }

    render(ctx) {
      if (!this.enabled) return;
      // Shockwaves
      ctx.save();
      for (const w of this.shockwaves) {
        const alpha = (1 - w.life / w.maxLife) * 0.75;
        ctx.strokeStyle = `rgba(255, 70, 110, ${alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Active resonant crystal shards
      for (const s of this.shards) {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * (3.2 + s.charge * 6));
        const jitter = s.charge > 0.2 ? (Math.random() - 0.5) * s.charge * 4 : 0;

        ctx.save();
        ctx.translate(s.x + jitter, s.y + jitter);

        // Danger aura
        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, s.radius + 18 + s.charge * 16);
        aura.addColorStop(0, `rgba(255, 64, 112, ${0.28 + s.charge * 0.35 + pulse * 0.12})`);
        aura.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, s.radius + 18 + s.charge * 16, 0, Math.PI * 2);
        ctx.fill();

        // Pulsing warning ring
        ctx.strokeStyle = `rgba(255, 92, 130, ${0.25 + s.charge * 0.6})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, s.radius + 6 - s.charge * 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Jagged crimson crystal shard silhouette
        ctx.rotate(s.angle);
        const grad = ctx.createLinearGradient(0, -24, 0, 24);
        grad.addColorStop(0, "#ffd4e0");
        grad.addColorStop(0.5, "#ff3b74");
        grad.addColorStop(1, "#5c0f28");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, -26);
        ctx.lineTo(12, -4);
        ctx.lineTo(8, 22);
        ctx.lineTo(-10, 20);
        ctx.lineTo(-14, -6);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = s.charge > 0.3 ? "#ffffff" : "#ff9ebb";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.restore();

        // Hazard micro-label
        ctx.fillStyle = s.charge > 0.2 ? "#ff9ebb" : "#c77a90";
        ctx.font = "700 8px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "center";
        ctx.fillText(s.charge > 0.2 ? "DANGER!" : s.label, s.x, s.y + s.radius + 10);
      }
    }
  }

  window.ResonantShards = ResonantShards;
})();
