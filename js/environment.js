(() => {
  "use strict";

  function seededRandom(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  class GeodeEnvironment {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.time = 0;

      const rand = seededRandom(4099);

      this.farPillars = this._buildPillars(rand, 9);
      this.topWall = this._buildHorizontalWall(rand, true, 16, 48, 92);
      this.bottomWall = this._buildHorizontalWall(rand, false, 16, 52, 98);
      this.leftWall = this._buildSideWall(rand, true, 11, 68, 128);
      this.rightWall = this._buildSideWall(rand, false, 11, 68, 128);
      this.crystalClusters = this._buildCrystalClusters(rand);
      this.motes = this._buildMotes(rand, 48);
      this.fogBands = this._buildFogBands(rand, 6);
      this.lightningTimer = 4.5 + rand() * 5;
      this.lightningAlpha = 0;
      this.lightningBolt = [];
      this.shadowSweep = 0;
    }

    _buildPillars(rand, count) {
      const pillars = [];
      for (let i = 0; i < count; i++) {
        const x = (i / (count - 1)) * this.width + (rand() - 0.5) * 70;
        const w = 28 + rand() * 58;
        const lean = (rand() - 0.5) * 34;
        const shade = 10 + Math.floor(rand() * 10);
        pillars.push({ x, w, lean, shade });
      }
      return pillars;
    }

    _buildHorizontalWall(rand, isTop, segments, minDepth, maxDepth) {
      const points = [];
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const x = t * this.width;
        const edgeBoost = Math.pow(Math.abs(t - 0.5) * 2, 1.8) * 65;
        const depth = minDepth + rand() * (maxDepth - minDepth) + edgeBoost;
        const y = isTop ? depth : this.height - depth;
        points.push({ x, y });
      }
      return points;
    }

    _buildSideWall(rand, isLeft, segments, minDepth, maxDepth) {
      const points = [];
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const y = t * this.height;
        const arch = Math.sin(t * Math.PI) * 34;
        const depth = minDepth + rand() * (maxDepth - minDepth) - arch * 0.4;
        const x = isLeft ? depth : this.width - depth;
        points.push({ x, y });
      }
      return points;
    }

    _buildCrystalClusters(rand) {
      const palettes = [
        { core: "#e8d8ff", mid: "#9a63ff", deep: "#3d1e73", glow: "rgba(154, 99, 255, 0.36)" },
        { core: "#d8fff8", mid: "#49c9c0", deep: "#124c4f", glow: "rgba(73, 201, 192, 0.30)" },
        { core: "#ffe4cc", mid: "#d46a4a", deep: "#511c19", glow: "rgba(212, 106, 74, 0.28)" },
      ];

      const anchors = [
        { x: 118, y: 120, angle: 0.9, scale: 1.05, palette: 0 },
        { x: 245, y: 74, angle: 1.55, scale: 0.82, palette: 1 },
        { x: 460, y: 60, angle: 1.68, scale: 0.72, palette: 0 },
        { x: 705, y: 76, angle: 1.9, scale: 0.85, palette: 0 },
        { x: 842, y: 132, angle: 2.35, scale: 1.08, palette: 1 },
        { x: 96, y: 315, angle: 0.25, scale: 0.96, palette: 2 },
        { x: 138, y: 452, angle: -0.68, scale: 1.15, palette: 0 },
        { x: 310, y: 476, angle: -1.42, scale: 0.88, palette: 1 },
        { x: 540, y: 486, angle: -1.62, scale: 0.9, palette: 0 },
        { x: 752, y: 468, angle: -2.02, scale: 1.05, palette: 2 },
        { x: 866, y: 336, angle: -2.85, scale: 0.98, palette: 0 },
      ];

      return anchors.map((a, idx) => {
        const shards = [];
        const shardCount = 3 + Math.floor(rand() * 3);
        for (let i = 0; i < shardCount; i++) {
          const spread = (i - (shardCount - 1) / 2) * (0.28 + rand() * 0.14);
          shards.push({
            angleOffset: spread,
            length: (36 + rand() * 54) * a.scale * (1 - Math.abs(spread) * 0.32),
            width: (9 + rand() * 11) * a.scale,
            tipSkew: (rand() - 0.5) * 0.35,
          });
        }
        return {
          x: a.x,
          y: a.y,
          angle: a.angle,
          palette: palettes[a.palette],
          phase: idx * 1.17 + rand() * 2,
          speed: 0.9 + rand() * 0.8,
          shards,
        };
      });
    }

    _buildMotes(rand, count) {
      const motes = [];
      for (let i = 0; i < count; i++) {
        motes.push({
          x: rand() * this.width,
          y: rand() * this.height,
          r: 0.8 + rand() * 2.2,
          vx: (rand() - 0.5) * 10,
          vy: -6 - rand() * 14,
          phase: rand() * Math.PI * 2,
          hue: rand() < 0.65 ? "180, 145, 255" : rand() < 0.85 ? "110, 230, 220" : "255, 165, 120",
        });
      }
      return motes;
    }

    _buildFogBands(rand, count) {
      const bands = [];
      for (let i = 0; i < count; i++) {
        bands.push({
          x: rand() * this.width,
          y: this.height * (0.36 + rand() * 0.55),
          rx: 180 + rand() * 190,
          ry: 38 + rand() * 44,
          speed: 10 + rand() * 14,
          dir: i % 2 === 0 ? 1 : -1,
          alpha: 0.045 + rand() * 0.05,
        });
      }
      return bands;
    }

    update(dt) {
      this.time += dt;

      for (const m of this.motes) {
        m.x += m.vx * dt + Math.sin(this.time * 0.8 + m.phase) * 5 * dt;
        m.y += m.vy * dt;
        if (m.y < -10) {
          m.y = this.height + 10;
          m.x = (m.x + 173) % this.width;
        }
        if (m.x < -10) m.x = this.width + 10;
        if (m.x > this.width + 10) m.x = -10;
      }

      for (const b of this.fogBands) {
        b.x += b.speed * b.dir * dt;
        if (b.dir > 0 && b.x - b.rx > this.width + 40) b.x = -b.rx - 40;
        if (b.dir < 0 && b.x + b.rx < -40) b.x = this.width + b.rx + 40;
      }

      // Dark subterranean lightning cycle
      this.shadowSweep += dt * 0.28;
      if (this.lightningAlpha > 0) {
        this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.4);
      } else {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this._triggerLightning();
          this.lightningTimer = 6 + Math.random() * 8;
        }
      }
    }

    _triggerLightning() {
      this.lightningAlpha = 0.72;
      this.lightningBolt = [];
      let x = 140 + Math.random() * (this.width - 280);
      let y = 0;
      this.lightningBolt.push({ x, y });
      for (let i = 0; i < 8; i++) {
        x += (Math.random() - 0.5) * 68;
        y += this.height / 8;
        this.lightningBolt.push({ x, y });
      }
    }

    render(ctx) {
      this._drawBackdrop(ctx);
      this._drawDistantPillars(ctx);
      this._drawCreepingShadows(ctx);
      this._drawDarkLightning(ctx);
      this._drawFog(ctx, 0.7);
      this._drawCrystalGlows(ctx);
      this._drawWalls(ctx);
      this._drawCrystals(ctx);
      this._drawFog(ctx, 0.55);
      this._drawMotes(ctx);
      this._drawHorrorVignette(ctx);
    }

    _drawCreepingShadows(ctx) {
      ctx.save();
      const sway = Math.sin(this.shadowSweep) * 90;
      const grad = ctx.createLinearGradient(0, 0, 0, this.height);
      grad.addColorStop(0, "rgba(4, 3, 10, 0.5)");
      grad.addColorStop(0.5, "rgba(8, 5, 18, 0.12)");
      grad.addColorStop(1, "rgba(3, 2, 8, 0.55)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(this.width * 0.5 + sway, this.height * 0.5, 220, this.height * 0.65, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawDarkLightning(ctx) {
      if (this.lightningAlpha <= 0 || this.lightningBolt.length < 2) return;
      ctx.save();
      // Ambient cold violet-blue flash behind cavern silhouettes
      ctx.fillStyle = `rgba(115, 92, 195, ${this.lightningAlpha * 0.14})`;
      ctx.fillRect(0, 0, this.width, this.height);

      // Jagged distant arc
      ctx.strokeStyle = `rgba(218, 200, 255, ${this.lightningAlpha * 0.55})`;
      ctx.lineWidth = 2.2;
      ctx.shadowColor = "#9a63ff";
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(this.lightningBolt[0].x, this.lightningBolt[0].y);
      for (let i = 1; i < this.lightningBolt.length; i++) {
        ctx.lineTo(this.lightningBolt[i].x, this.lightningBolt[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    _drawBackdrop(ctx) {
      const grad = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.46,
        36,
        this.width * 0.5,
        this.height * 0.5,
        this.width * 0.62
      );
      grad.addColorStop(0, "#17142b");
      grad.addColorStop(0.45, "#0d0f1d");
      grad.addColorStop(1, "#05060b");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);

      // Eerie abyssal rift behind the hollow center
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 0.9);
      const rift = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.48,
        10,
        this.width * 0.5,
        this.height * 0.48,
        240
      );
      rift.addColorStop(0, `rgba(116, 70, 195, ${0.14 + pulse * 0.06})`);
      rift.addColorStop(0.55, `rgba(38, 66, 88, ${0.08 + pulse * 0.03})`);
      rift.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = rift;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    _drawDistantPillars(ctx) {
      ctx.save();
      for (const p of this.farPillars) {
        ctx.fillStyle = `rgb(${p.shade}, ${p.shade + 2}, ${p.shade + 12})`;
        ctx.beginPath();
        ctx.moveTo(p.x - p.w * 0.55, this.height);
        ctx.lineTo(p.x - p.w * 0.3 + p.lean, 0);
        ctx.lineTo(p.x + p.w * 0.3 + p.lean, 0);
        ctx.lineTo(p.x + p.w * 0.55, this.height);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    _drawFog(ctx, intensity) {
      ctx.save();
      for (const b of this.fogBands) {
        const grad = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.rx);
        const alpha = b.alpha * intensity;
        grad.addColorStop(0, `rgba(112, 96, 168, ${alpha})`);
        grad.addColorStop(0.6, `rgba(42, 54, 82, ${alpha * 0.45})`);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, b.rx, b.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawCrystalGlows(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const c of this.crystalClusters) {
        const pulse = 0.78 + 0.22 * Math.sin(this.time * c.speed + c.phase);
        const radius = 92 * pulse;
        const grad = ctx.createRadialGradient(c.x, c.y, 6, c.x, c.y, radius);
        grad.addColorStop(0, c.palette.glow);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(c.x, c.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawWallPoly(ctx, points, closePoints, fillStyle, edgeColor) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      for (const cp of closePoints) {
        ctx.lineTo(cp.x, cp.y);
      }
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();

      // Inner rocky ridge rim light
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.strokeStyle = edgeColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    _drawWalls(ctx) {
      const topGrad = ctx.createLinearGradient(0, 0, 0, 150);
      topGrad.addColorStop(0, "#05060a");
      topGrad.addColorStop(1, "#181a28");
      this._drawWallPoly(
        ctx,
        this.topWall,
        [
          { x: this.width, y: 0 },
          { x: 0, y: 0 },
        ],
        topGrad,
        "rgba(130, 118, 178, 0.25)"
      );

      const botGrad = ctx.createLinearGradient(0, this.height, 0, this.height - 160);
      botGrad.addColorStop(0, "#05060a");
      botGrad.addColorStop(1, "#191926");
      this._drawWallPoly(
        ctx,
        this.bottomWall,
        [
          { x: this.width, y: this.height },
          { x: 0, y: this.height },
        ],
        botGrad,
        "rgba(116, 134, 170, 0.22)"
      );

      const leftGrad = ctx.createLinearGradient(0, 0, 140, 0);
      leftGrad.addColorStop(0, "#05060a");
      leftGrad.addColorStop(1, "#171724");
      this._drawWallPoly(
        ctx,
        this.leftWall,
        [
          { x: 0, y: this.height },
          { x: 0, y: 0 },
        ],
        leftGrad,
        "rgba(148, 108, 190, 0.2)"
      );

      const rightGrad = ctx.createLinearGradient(this.width, 0, this.width - 140, 0);
      rightGrad.addColorStop(0, "#05060a");
      rightGrad.addColorStop(1, "#171724");
      this._drawWallPoly(
        ctx,
        this.rightWall,
        [
          { x: this.width, y: this.height },
          { x: this.width, y: 0 },
        ],
        rightGrad,
        "rgba(96, 165, 180, 0.2)"
      );
    }

    _drawCrystals(ctx) {
      for (const c of this.crystalClusters) {
        const pulse = 0.8 + 0.2 * Math.sin(this.time * c.speed + c.phase);
        ctx.save();
        ctx.translate(c.x, c.y);

        for (const s of c.shards) {
          ctx.save();
          ctx.rotate(c.angle + s.angleOffset);

          const len = s.length;
          const hw = s.width * 0.5;
          const shoulder = len * 0.72;
          const tipX = len;
          const tipY = s.tipSkew * hw;

          // Base crystal silhouette
          const bodyGrad = ctx.createLinearGradient(0, -hw, len, hw);
          bodyGrad.addColorStop(0, c.palette.deep);
          bodyGrad.addColorStop(0.55, c.palette.mid);
          bodyGrad.addColorStop(1, c.palette.core);

          ctx.beginPath();
          ctx.moveTo(0, -hw * 0.8);
          ctx.lineTo(shoulder, -hw);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(shoulder, hw);
          ctx.lineTo(0, hw * 0.8);
          ctx.closePath();
          ctx.fillStyle = bodyGrad;
          ctx.globalAlpha = 0.78 + pulse * 0.2;
          ctx.fill();

          // Dark facet side
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(shoulder, hw);
          ctx.lineTo(0, hw * 0.8);
          ctx.closePath();
          ctx.fillStyle = "rgba(8, 6, 18, 0.32)";
          ctx.fill();

          // Glowing specular ridge
          ctx.beginPath();
          ctx.moveTo(2, -hw * 0.2);
          ctx.lineTo(shoulder * 0.96, -hw * 0.28);
          ctx.lineTo(tipX, tipY);
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 + pulse * 0.32})`;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          ctx.restore();
        }

        ctx.restore();
      }
    }

    _drawMotes(ctx) {
      ctx.save();
      for (const m of this.motes) {
        const twinkle = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(this.time * 2.1 + m.phase));
        ctx.fillStyle = `rgba(${m.hue}, ${twinkle * 0.75})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawHorrorVignette(ctx) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 0.65);
      const vig = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        this.width * 0.24,
        this.width * 0.5,
        this.height * 0.5,
        this.width * 0.58
      );
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(0.72, `rgba(6, 5, 14, ${0.38 + pulse * 0.08})`);
      vig.addColorStop(1, "rgba(2, 2, 6, 0.88)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  window.GeodeEnvironment = GeodeEnvironment;
})();
