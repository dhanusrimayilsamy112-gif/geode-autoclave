(() => {
  "use strict";

  class QuartzFacets {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.time = 0;
      this.hovered = null;
      this.emitTimer = 0;
      this.packets = [];

      // Three angled quartz deflector facets positioned in the central hollow
      this.facets = [
        { id: "facet-top", x: 480, y: 128, len: 68, angle: Math.PI * 0.16, flash: 0, color: "#c49bff" },
        { id: "facet-left", x: 388, y: 360, len: 56, angle: -Math.PI * 0.2, flash: 0, color: "#6ee7df" },
        { id: "facet-right", x: 572, y: 360, len: 56, angle: Math.PI * 0.2, flash: 0, color: "#ffb884" },
      ];

      // Fixed angled bumper walls blocking direct steam paths to the target trays
      this.bumpers = [
        { id: "bumper-left", x: 270, y: 348, len: 88, angle: -Math.PI * 0.12, flash: 0 },
        { id: "bumper-right", x: 690, y: 348, len: 88, angle: Math.PI * 0.12, flash: 0 },
        { id: "bumper-center", x: 480, y: 398, len: 76, angle: 0, flash: 0 },
      ];
    }

    setPointer(x, y) {
      this.hovered = null;
      for (const f of this.facets) {
        if (Math.hypot(x - f.x, y - f.y) <= f.len * 0.55) {
          this.hovered = f.id;
          return;
        }
      }
    }

    handleClick(x, y) {
      for (const f of this.facets) {
        if (Math.hypot(x - f.x, y - f.y) <= f.len * 0.55) {
          this.rotateFacet(f.id);
          return true;
        }
      }
      return false;
    }

    rotateFacet(facetId) {
      const f = this.facets.find((item) => item.id === facetId);
      if (!f) return;
      f.angle += Math.PI / 6; // 30-degree crisp snap
      f.flash = 1;
    }

    rotateAll() {
      for (const f of this.facets) {
        f.angle += Math.PI / 6;
        f.flash = 1;
      }
    }

    _spawnPacket(x, y, vx, vy, color) {
      if (this.packets.length >= 28) {
        this.packets.shift();
      }
      this.packets.push({
        x,
        y,
        vx,
        vy,
        color,
        life: 0,
        maxLife: 2.6,
        bounces: 0,
        trail: [{ x, y }],
      });
    }

    update(dt, layout, hazards) {
      this.time += dt;
      this.emitTimer += dt;
      this.bumpersEnabled = layout.bumpersEnabled !== false;

      for (const f of this.facets) {
        if (f.flash > 0) f.flash = Math.max(0, f.flash - dt * 2.8);
      }
      for (const b of this.bumpers) {
        if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 3.0);
      }

      // Emit directional steam packets from active valves toward facets
      if (this.emitTimer >= 0.48) {
        this.emitTimer = 0;
        const vCenter = layout.valves[1];
        const vLeft = layout.valves[0];
        const vRight = layout.valves[2];

        if (vCenter.isOpen || Math.abs(layout.steamFlowRate) > 0.01) {
          this._spawnPacket(vCenter.x, vCenter.y - 16, (Math.random() - 0.5) * 40, -135, "#7dd3fc");
        }
        if (vLeft.isOpen) {
          this._spawnPacket(vLeft.x, vLeft.y + 18, -18, 130, "#c49bff");
        }
        if (vRight.isOpen) {
          this._spawnPacket(vRight.x, vRight.y + 18, 18, 130, "#6ee7df");
        }
      }

      // Move packets and compute directional rebounds off angled quartz facets
      for (let i = this.packets.length - 1; i >= 0; i--) {
        const p = this.packets[i];
        p.life += dt;
        const prevX = p.x;
        const prevY = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 10) p.trail.shift();

        // Check facet collisions (segment reflection)
        for (const f of this.facets) {
          const dx = Math.cos(f.angle) * f.len * 0.5;
          const dy = Math.sin(f.angle) * f.len * 0.5;
          const ax = f.x - dx;
          const ay = f.y - dy;
          const bx = f.x + dx;
          const by = f.y + dy;

          if (this._segmentsIntersect(prevX, prevY, p.x, p.y, ax, ay, bx, by)) {
            // Surface normal perpendicular to facet angle
            let nx = -Math.sin(f.angle);
            let ny = Math.cos(f.angle);
            const dot = p.vx * nx + p.vy * ny;
            if (dot > 0) {
              nx = -nx;
              ny = -ny;
            }
            const refDot = p.vx * nx + p.vy * ny;
            p.vx = p.vx - 2 * refDot * nx;
            p.vy = p.vy - 2 * refDot * ny;
            p.x += nx * 4;
            p.y += ny * 4;
            p.bounces += 1;
            p.color = f.color;
            f.flash = 1;
          }
        }

        // Check angled bumper wall collisions (Level 2+ blocks direct paths to trays)
        if (this.bumpersEnabled) {
          for (const b of this.bumpers) {
            const dx = Math.cos(b.angle) * b.len * 0.5;
            const dy = Math.sin(b.angle) * b.len * 0.5;
            const ax = b.x - dx;
            const ay = b.y - dy;
            const bx = b.x + dx;
            const by = b.y + dy;

            if (this._segmentsIntersect(prevX, prevY, p.x, p.y, ax, ay, bx, by)) {
              let nx = -Math.sin(b.angle);
              let ny = Math.cos(b.angle);
              const dot = p.vx * nx + p.vy * ny;
              if (dot > 0) {
                nx = -nx;
                ny = -ny;
              }
              const refDot = p.vx * nx + p.vy * ny;
              p.vx = p.vx - 2 * refDot * nx;
              p.vy = p.vy - 2 * refDot * ny;
              p.x += nx * 4;
              p.y += ny * 4;
              p.bounces += 1;
              p.color = "#ffcf70";
              b.flash = 1;
            }
          }
        }

        // Check collision between moving steam packet and active resonant crystal hazards
        if (hazards && hazards.enabled && hazards.shards) {
          for (const s of hazards.shards) {
            const dist = Math.hypot(p.x - s.x, p.y - s.y);
            if (dist <= s.radius + 4) {
              const nx = (p.x - s.x) / (dist || 1);
              const ny = (p.y - s.y) / (dist || 1);
              const speed = Math.hypot(p.vx, p.vy) * 1.15;
              p.vx = nx * speed;
              p.vy = ny * speed;
              p.x = s.x + nx * (s.radius + 6);
              p.y = s.y + ny * (s.radius + 6);
              p.bounces += 1;
              p.hazard = true;
              p.color = "#ff3b74";
              s.charge = Math.min(1, s.charge + 0.35);
              hazards.shockwaves.push({
                x: s.x,
                y: s.y,
                r: 8,
                maxR: 62,
                life: 0,
                maxLife: 0.38,
              });
              layout._showFeedback("WARNING: STEAM HIT CRYSTAL HAZARD!");
            }
          }
        }

        // Check if reflected steam packet hits either autoclave node
        let hitNode = false;
        if (p.bounces > 0) {
          for (const n of layout.nodes) {
            if (Math.hypot(p.x - n.x, p.y - n.y) <= n.radius - 4) {
              if (p.hazard) {
                n.pressure = Math.min(0.98, n.pressure + 0.05);
                layout.hud.integrity = Math.max(0, layout.hud.integrity - 4);
                layout._showFeedback(`HAZARD IMPACT: ${n.label}!`);
              } else {
                n.pressure = Math.min(0.96, n.pressure + 0.012);
              }
              n.pulseTimer = p.hazard ? 0.45 : 0.2;
              hitNode = true;
              break;
            }
          }
        }

        if (
          hitNode ||
          p.life >= p.maxLife ||
          p.x < 0 ||
          p.x > this.width ||
          p.y < 70 ||
          p.y > this.height - 46
        ) {
          this.packets.splice(i, 1);
        }
      }
    }

    _segmentsIntersect(x1, y1, x2, y2, x3, y3, x4, y4) {
      const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
      if (Math.abs(denom) < 0.0001) return false;
      const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
      const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;
      return t >= 0 && t <= 1 && u >= 0 && u <= 1;
    }

    render(ctx) {
      this._drawPackets(ctx);
      if (this.bumpersEnabled) {
        this._drawBumpers(ctx);
      }
      this._drawFacets(ctx);
    }

    _drawBumpers(ctx) {
      for (const b of this.bumpers) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);

        const hw = b.len * 0.5;
        if (b.flash > 0) {
          ctx.shadowColor = "#ffcf70";
          ctx.shadowBlur = 12 * b.flash;
        }

        // Armored bumper bar
        ctx.fillStyle = b.flash > 0 ? "#4a4332" : "#24293a";
        ctx.strokeStyle = b.flash > 0 ? "#ffcf70" : "#7c87a6";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-hw, -5, b.len, 10, 4);
        ctx.fill();
        ctx.stroke();

        // Brass chevron caution stripe
        ctx.strokeStyle = "rgba(255, 196, 107, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-hw + 12, 0);
        ctx.lineTo(hw - 12, 0);
        ctx.stroke();

        ctx.restore();
      }
    }

    _drawPackets(ctx) {
      ctx.save();
      for (const p of this.packets) {
        const alpha = (1 - p.life / p.maxLife) * 0.85;
        if (p.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let i = 1; i < p.trail.length; i++) {
            ctx.lineTo(p.trail[i].x, p.trail[i].y);
          }
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = alpha * 0.45;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawFacets(ctx) {
      for (const f of this.facets) {
        const isHovered = this.hovered === f.id;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.angle);

        // Glow aura
        if (f.flash > 0 || isHovered) {
          ctx.shadowColor = f.color;
          ctx.shadowBlur = 14 + f.flash * 16;
        }

        // Angled quartz blade polygon
        const hw = f.len * 0.5;
        ctx.fillStyle = f.flash > 0 ? "#f3ebff" : f.color;
        ctx.globalAlpha = 0.72 + f.flash * 0.28;
        ctx.beginPath();
        ctx.moveTo(-hw, 0);
        ctx.lineTo(-hw + 10, -7);
        ctx.lineTo(hw - 10, -7);
        ctx.lineTo(hw, 0);
        ctx.lineTo(hw - 10, 7);
        ctx.lineTo(-hw + 10, 7);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.strokeStyle = isHovered ? "#ffffff" : "rgba(255, 255, 255, 0.7)";
        ctx.lineWidth = isHovered ? 2.2 : 1.4;
        ctx.stroke();

        ctx.restore();

        // Subtle label
        ctx.fillStyle = isHovered ? "#ffffff" : "#9aa6c4";
        ctx.font = "600 8px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "center";
        ctx.fillText("QUARTZ", f.x, f.y + 20);
      }
    }
  }

  window.QuartzFacets = QuartzFacets;
})();
