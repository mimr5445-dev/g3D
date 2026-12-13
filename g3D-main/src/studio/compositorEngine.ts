import { buildCssFilterFromGrading } from "./colorGrading";
import {
  CompositingLayer,
  ShotTransitionType,
  StudioMode,
  StudioShot,
  TimelineClip,
} from "./types";

export class CompositorEngine {
  private prevFrameCanvas: HTMLCanvasElement | null = null;
  private grainCanvas: HTMLCanvasElement | null = null;

  private ensureAuxCanvases(w: number, h: number) {
    if (typeof document === "undefined") return;
    if (!this.prevFrameCanvas) {
      this.prevFrameCanvas = document.createElement("canvas");
    }
    if (this.prevFrameCanvas.width !== w || this.prevFrameCanvas.height !== h) {
      this.prevFrameCanvas.width = w;
      this.prevFrameCanvas.height = h;
    }
    if (!this.grainCanvas) {
      this.grainCanvas = document.createElement("canvas");
      this.grainCanvas.width = 160;
      this.grainCanvas.height = 160;
      const gctx = this.grainCanvas.getContext("2d");
      if (gctx) {
        const img = gctx.createImageData(160, 160);
        for (let i = 0; i < img.data.length; i += 4) {
          const v = Math.floor(Math.random() * 255);
          img.data[i] = v;
          img.data[i + 1] = v;
          img.data[i + 2] = v;
          img.data[i + 3] = 95;
        }
        gctx.putImageData(img, 0, 0);
      }
    }
  }

  private applyLayerMaskClip(
    ctx: CanvasRenderingContext2D,
    layer: CompositingLayer,
    w: number,
    h: number
  ) {
    const { top, right, bottom, left } = layer.crop;
    const cx = left * w;
    const cy = top * h;
    const cw = Math.max(8, w * (1 - left - right));
    const ch = Math.max(8, h * (1 - top - bottom));

    ctx.beginPath();
    if (layer.mask.enabled && layer.mask.shape === "circle") {
      const r = Math.min(cw, ch) * 0.44;
      ctx.arc(cx + cw / 2, cy + ch / 2, r, 0, Math.PI * 2);
    } else if (layer.mask.enabled && layer.mask.shape === "rectangle") {
      const padX = cw * 0.12;
      const padY = ch * 0.12;
      ctx.roundRect(cx + padX, cy + padY, cw - padX * 2, ch - padY * 2, 18);
    } else {
      ctx.rect(cx, cy, cw, ch);
    }
    ctx.clip();
  }

  public compositeFrame(params: {
    outputCanvas: HTMLCanvasElement;
    webglCanvas: HTMLCanvasElement;
    shot: StudioShot;
    currentTime: number;
    shotLocalTime: number;
    activeTextClips: TimelineClip[];
    studioMode: StudioMode;
    showHudGuides?: boolean;
  }) {
    const {
      outputCanvas,
      webglCanvas,
      shot,
      currentTime,
      shotLocalTime,
      activeTextClips,
      studioMode,
      showHudGuides,
    } = params;

    const ctx = outputCanvas.getContext("2d");
    if (!ctx) return;

    const w = outputCanvas.width;
    const h = outputCanvas.height;
    if (w === 0 || h === 0) return;

    this.ensureAuxCanvases(w, h);

    // Clear master frame
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#060911";
    ctx.fillRect(0, 0, w, h);

    const adjLayer = shot.layers.find((l) => l.type === "adjustment_color");
    const postLayer = shot.layers.find((l) => l.type === "post_processing");
    const adjEnabled = adjLayer ? adjLayer.visible : true;
    const adjOpacity = adjLayer ? adjLayer.opacity : 1;
    const postEnabled = postLayer ? postLayer.visible : true;
    const postOpacity = postLayer ? postLayer.opacity : 1;

    const cssFilter =
      adjEnabled && shot.postProcessing.colorCorrection.enabled
        ? buildCssFilterFromGrading(shot.colorGrading, shot.postProcessing, adjOpacity)
        : "none";

    // Render layers from bottom to top (reverse of shot.layers array where index 0 is top)
    const bottomToTop = [...shot.layers].reverse();

    for (const layer of bottomToTop) {
      if (!layer.visible || layer.opacity <= 0.005) continue;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
      ctx.globalCompositeOperation = layer.blendMode;

      // Apply layer transform around center
      const tx = (layer.positionX / 100) * w;
      const ty = (layer.positionY / 100) * h;
      ctx.translate(w / 2 + tx, h / 2 + ty);
      if (layer.rotation !== 0) {
        ctx.rotate((layer.rotation * Math.PI) / 180);
      }
      if (layer.scale !== 1) {
        ctx.scale(layer.scale, layer.scale);
      }
      ctx.translate(-w / 2, -h / 2);

      this.applyLayerMaskClip(ctx, layer, w, h);

      if (layer.type === "backdrop_image") {
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, layer.backdropColor || "#0b1324");
        grad.addColorStop(1, "#05070d");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      } else if (layer.type === "scene_3d") {
        ctx.filter = cssFilter;
        ctx.drawImage(webglCanvas, 0, 0, w, h);
        ctx.filter = "none";

        // Motion blur frame blend
        if (
          postEnabled &&
          shot.postProcessing.motionBlur.enabled &&
          shot.postProcessing.motionBlur.intensity > 0.02 &&
          this.prevFrameCanvas
        ) {
          ctx.save();
          ctx.globalAlpha = shot.postProcessing.motionBlur.intensity * 0.42 * postOpacity;
          ctx.drawImage(this.prevFrameCanvas, 0, 0, w, h);
          ctx.restore();
        }
      } else if (layer.type === "adjustment_color") {
        // Temperature / Tint / Color Wheels split-toning pass
        const g = shot.colorGrading;
        if (Math.abs(g.temperature) > 1 || Math.abs(g.tint) > 1) {
          ctx.save();
          ctx.globalCompositeOperation = "soft-light";
          const warmR = g.temperature > 0 ? 255 : 70;
          const warmB = g.temperature < 0 ? 255 : 80;
          const greenShift = 128 - g.tint * 0.8;
          const strength =
            Math.min(0.45, (Math.abs(g.temperature) + Math.abs(g.tint)) / 260) *
            layer.opacity;
          ctx.fillStyle = `rgba(${warmR}, ${Math.round(greenShift)}, ${warmB}, ${strength.toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        // Lift / Gain color wheels subtle cinematic wash
        const liftMag =
          Math.abs(g.liftWheel.r) + Math.abs(g.liftWheel.g) + Math.abs(g.liftWheel.b);
        const gainMag =
          Math.abs(g.gainWheel.r) + Math.abs(g.gainWheel.g) + Math.abs(g.gainWheel.b);
        if (liftMag > 0.02 || gainMag > 0.02) {
          ctx.save();
          ctx.globalCompositeOperation = "overlay";
          const r = Math.round(128 + (g.gainWheel.r + g.liftWheel.r) * 95);
          const gr = Math.round(128 + (g.gainWheel.g + g.liftWheel.g) * 95);
          const b = Math.round(128 + (g.gainWheel.b + g.liftWheel.b) * 95);
          ctx.fillStyle = `rgba(${Math.max(0, Math.min(255, r))},${Math.max(0, Math.min(255, gr))},${Math.max(0, Math.min(255, b))},${(0.18 * layer.opacity).toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        if (layer.tintColor) {
          ctx.save();
          ctx.globalCompositeOperation = "color-dodge";
          ctx.fillStyle = layer.tintColor;
          ctx.globalAlpha = 0.14 * layer.opacity;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }
      } else if (layer.type === "post_processing") {
        const pp = shot.postProcessing;

        // 1. Bloom glow pass
        if (pp.bloom.enabled && pp.bloom.intensity > 0.01) {
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          ctx.globalAlpha = pp.bloom.intensity * 0.45 * layer.opacity;
          ctx.filter = `blur(${Math.max(4, Math.round(pp.bloom.radius))}px) brightness(1.25)`;
          ctx.drawImage(webglCanvas, 0, 0, w, h);
          ctx.filter = "none";
          ctx.restore();
        }

        // 2. Depth of Field edge blur simulation (linked to shot camera DoF or Post DoF)
        if ((pp.depthOfField.enabled || shot.camera.dofEnabled) && pp.depthOfField.intensity > 0.01) {
          const blurPx = Math.max(2, Math.round(pp.depthOfField.intensity * 10));
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, w, h);
          ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.34, 0, Math.PI * 2, true);
          ctx.clip("evenodd");
          ctx.globalAlpha = Math.min(0.75, pp.depthOfField.intensity * 0.85);
          ctx.filter = `blur(${blurPx}px)`;
          ctx.drawImage(webglCanvas, 0, 0, w, h);
          ctx.filter = "none";
          ctx.restore();
        }

        // 3. Chromatic Aberration edge shift
        if (pp.chromaticAberration.enabled && pp.chromaticAberration.intensity > 0.01) {
          const shift = Math.max(1.5, pp.chromaticAberration.intensity * 7);
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = pp.chromaticAberration.intensity * 0.16;
          ctx.drawImage(webglCanvas, -shift, 0, w + shift * 2, h);
          ctx.restore();
        }

        // 4. Atmospheric Fog gradient overlay
        if (pp.fog.enabled && pp.fog.intensity > 0.02) {
          const fogGrad = ctx.createLinearGradient(0, h * 0.3, 0, h);
          fogGrad.addColorStop(0, "rgba(15,23,42,0)");
          fogGrad.addColorStop(1, pp.fog.color || "#334155");
          ctx.save();
          ctx.globalAlpha = pp.fog.intensity * 0.36 * layer.opacity;
          ctx.fillStyle = fogGrad;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        // 5. Vignette lens falloff
        if (pp.vignette.enabled && pp.vignette.intensity > 0.01) {
          const radGrad = ctx.createRadialGradient(
            w / 2,
            h / 2,
            Math.min(w, h) * 0.28,
            w / 2,
            h / 2,
            Math.max(w, h) * 0.72
          );
          radGrad.addColorStop(0, "rgba(0,0,0,0)");
          radGrad.addColorStop(
            1,
            `rgba(0,0,0,${Math.min(0.92, pp.vignette.intensity * 0.9 * layer.opacity).toFixed(3)})`
          );
          ctx.fillStyle = radGrad;
          ctx.fillRect(0, 0, w, h);
        }

        // 6. Film Grain procedural overlay
        if (pp.filmGrain.enabled && pp.filmGrain.intensity > 0.01 && this.grainCanvas) {
          ctx.save();
          ctx.globalCompositeOperation = "overlay";
          ctx.globalAlpha = pp.filmGrain.intensity * 0.35 * layer.opacity;
          const ox = Math.floor((currentTime * 97) % 64);
          const oy = Math.floor((currentTime * 53) % 64);
          const pat = ctx.createPattern(this.grainCanvas, "repeat");
          if (pat) {
            ctx.translate(-ox, -oy);
            ctx.fillStyle = pat;
            ctx.fillRect(ox, oy, w + 64, h + 64);
          }
          ctx.restore();
        }
      } else if (layer.type === "text_title") {
        this.renderLayerGraphicsAndText(
          ctx,
          layer,
          activeTextClips,
          shotLocalTime,
          shot.duration,
          studioMode,
          w,
          h
        );
      }

      ctx.restore();
    }

    // Store copy for next-frame motion blur
    if (this.prevFrameCanvas) {
      const pctx = this.prevFrameCanvas.getContext("2d");
      if (pctx) {
        pctx.clearRect(0, 0, w, h);
        pctx.drawImage(webglCanvas, 0, 0, w, h);
      }
    }

    // Shot transition effect near end of shot
    this.renderShotTransition(ctx, shot.camera.transitionToNext, shotLocalTime, shot.duration, shot.camera.transitionDuration, w, h);

    // Optional studio HUD guides (only during interactive editing, NOT final export)
    if (showHudGuides) {
      this.renderStudioSafeGuides(ctx, studioMode, w, h);
    }

    ctx.restore();
  }

  private renderLayerGraphicsAndText(
    ctx: CanvasRenderingContext2D,
    layer: CompositingLayer,
    activeTextClips: TimelineClip[],
    shotLocalTime: number,
    shotDuration: number,
    studioMode: StudioMode,
    w: number,
    h: number
  ) {
    const scaleFactor = Math.max(0.65, Math.min(1.8, w / 1280));

    // 1. Layer-specific graphical overlays (Documentary Chart / Comparison / Chapter / Geo Callout)
    if (layer.overlayStyle === "stat_chart" && layer.chartData && layer.chartData.length > 0) {
      const animP = Math.min(1, shotLocalTime / Math.max(0.8, shotDuration * 0.55));
      const boxW = w * 0.44;
      const boxH = h * 0.42;
      const bx = w * 0.06;
      const by = h * 0.22;

      ctx.save();
      ctx.fillStyle = "rgba(9, 13, 22, 0.84)";
      ctx.strokeStyle = "rgba(245, 158, 11, 0.55)";
      ctx.lineWidth = 2 * scaleFactor;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 12 * scaleFactor);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.font = `bold ${Math.round(18 * scaleFactor)}px sans-serif`;
      ctx.textAlign = "right";
      ctx.fillText(layer.overlayTitle || "مؤشرات البيانات التحليلية", bx + boxW - 20 * scaleFactor, by + 34 * scaleFactor);

      const maxVal = Math.max(1, ...layer.chartData.map((d) => d.value));
      const rowH = (boxH - 65 * scaleFactor) / layer.chartData.length;
      layer.chartData.forEach((item, idx) => {
        const ry = by + 56 * scaleFactor + idx * rowH;
        const barMaxW = boxW * 0.58;
        const curW = barMaxW * (item.value / maxVal) * animP;
        ctx.fillStyle = item.color || "#f59e0b";
        ctx.beginPath();
        ctx.roundRect(bx + 20 * scaleFactor, ry, Math.max(4, curW), rowH * 0.52, 5);
        ctx.fill();

        ctx.fillStyle = "#e2e8f0";
        ctx.font = `${Math.round(14 * scaleFactor)}px sans-serif`;
        ctx.textAlign = "right";
        ctx.fillText(
          `${item.label} (${Math.round(item.value * animP)}%)`,
          bx + boxW - 20 * scaleFactor,
          ry + rowH * 0.38
        );
      });
      ctx.restore();
    } else if (layer.overlayStyle === "comparison_split") {
      ctx.save();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3 * scaleFactor;
      ctx.beginPath();
      ctx.moveTo(w / 2, h * 0.08);
      ctx.lineTo(w / 2, h * 0.88);
      ctx.stroke();

      ctx.fillStyle = "rgba(9,13,22,0.82)";
      ctx.fillRect(w * 0.08, h * 0.09, 170 * scaleFactor, 36 * scaleFactor);
      ctx.fillRect(w * 0.92 - 170 * scaleFactor, h * 0.09, 170 * scaleFactor, 36 * scaleFactor);
      ctx.fillStyle = "#fbbf24";
      ctx.font = `bold ${Math.round(15 * scaleFactor)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(layer.overlayTitle || "المرحلة الحديثة", w * 0.08 + 85 * scaleFactor, h * 0.09 + 23 * scaleFactor);
      ctx.fillText(layer.overlaySubtitle || "المرحلة السابقة", w * 0.92 - 85 * scaleFactor, h * 0.09 + 23 * scaleFactor);
      ctx.restore();
    } else if (layer.overlayTitle) {
      this.drawStyledBanner(
        ctx,
        layer.overlayTitle,
        layer.overlaySubtitle || "",
        layer.overlayStyle || (studioMode === "documentary" ? "doc_lower_third" : "cinematic_sub"),
        scaleFactor,
        w,
        h,
        0
      );
    }

    // 2. Active Timeline Text Clips
    activeTextClips.forEach((clip, index) => {
      if (!clip.textContent) return;
      const styleMap: Record<string, CompositingLayer["overlayStyle"]> = {
        subtitle: "cinematic_sub",
        title: "chapter_card",
        lower_third: "doc_lower_third",
        map_pin: "geo_callout",
        stat_banner: "doc_lower_third",
      };
      this.drawStyledBanner(
        ctx,
        clip.textContent,
        clip.textSubContent || "",
        styleMap[clip.textStyle || "subtitle"] || "cinematic_sub",
        scaleFactor,
        w,
        h,
        index
      );
    });
  }

  private drawStyledBanner(
    ctx: CanvasRenderingContext2D,
    title: string,
    subtitle: string,
    style: NonNullable<CompositingLayer["overlayStyle"]>,
    scaleFactor: number,
    w: number,
    h: number,
    stackIndex: number
  ) {
    ctx.save();
    if (style === "doc_lower_third" || style === "geo_callout") {
      const bw = Math.min(w * 0.62, 540 * scaleFactor);
      const bh = subtitle ? 68 * scaleFactor : 46 * scaleFactor;
      const bx = w - bw - 36 * scaleFactor;
      const by = h - bh - (42 + stackIndex * 76) * scaleFactor;

      ctx.fillStyle = "rgba(10, 15, 26, 0.86)";
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 8 * scaleFactor);
      ctx.fill();

      // Accent bar on the right (RTL)
      ctx.fillStyle = style === "geo_callout" ? "#eab308" : "#38bdf8";
      ctx.fillRect(bx + bw - 6 * scaleFactor, by, 6 * scaleFactor, bh);

      ctx.fillStyle = "#f8fafc";
      ctx.font = `bold ${Math.round(19 * scaleFactor)}px sans-serif`;
      ctx.textAlign = "right";
      ctx.fillText(title, bx + bw - 18 * scaleFactor, by + 27 * scaleFactor);

      if (subtitle) {
        ctx.fillStyle = "#94a3b8";
        ctx.font = `${Math.round(13.5 * scaleFactor)}px sans-serif`;
        ctx.fillText(subtitle, bx + bw - 18 * scaleFactor, by + 50 * scaleFactor);
      }
    } else if (style === "chapter_card") {
      ctx.fillStyle = "rgba(8, 11, 18, 0.72)";
      const ch = 84 * scaleFactor;
      ctx.fillRect(0, h * 0.42, w, ch);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(w * 0.35, h * 0.42, w * 0.3, 3 * scaleFactor);

      ctx.fillStyle = "#ffffff";
      ctx.font = `bold ${Math.round(26 * scaleFactor)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(title, w / 2, h * 0.42 + 40 * scaleFactor);
      if (subtitle) {
        ctx.fillStyle = "#cbd5e1";
        ctx.font = `${Math.round(15 * scaleFactor)}px sans-serif`;
        ctx.fillText(subtitle, w / 2, h * 0.42 + 66 * scaleFactor);
      }
    } else {
      // Cinematic subtitle centered at bottom
      const y = h - (44 + stackIndex * 42) * scaleFactor;
      ctx.font = `600 ${Math.round(19 * scaleFactor)}px sans-serif`;
      const metrics = ctx.measureText(title);
      const padX = 18 * scaleFactor;
      const bgW = Math.min(w * 0.86, metrics.width + padX * 2);
      ctx.fillStyle = "rgba(5, 8, 15, 0.74)";
      ctx.beginPath();
      ctx.roundRect((w - bgW) / 2, y - 24 * scaleFactor, bgW, 34 * scaleFactor, 6 * scaleFactor);
      ctx.fill();

      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.fillText(title, w / 2, y);
    }
    ctx.restore();
  }

  private renderShotTransition(
    ctx: CanvasRenderingContext2D,
    type: ShotTransitionType,
    shotLocalTime: number,
    shotDuration: number,
    transDur: number,
    w: number,
    h: number
  ) {
    if (type === "cut" || shotDuration <= 0.4) return;
    const d = Math.min(shotDuration * 0.4, Math.max(0.2, transDur || 0.5));
    const remaining = shotDuration - shotLocalTime;
    if (remaining > d) return;

    const p = 1 - Math.max(0, remaining / d);
    ctx.save();
    if (type === "fade_black" || type === "dissolve") {
      ctx.fillStyle = `rgba(4, 6, 12, ${(p * (type === "fade_black" ? 0.96 : 0.65)).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    } else if (type === "flash") {
      ctx.fillStyle = `rgba(255, 250, 235, ${(p * 0.85).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    } else if (type === "wipe_horizontal") {
      ctx.fillStyle = "#060911";
      ctx.fillRect(0, 0, w * p, h);
    }
    ctx.restore();
  }

  private renderStudioSafeGuides(
    ctx: CanvasRenderingContext2D,
    studioMode: StudioMode,
    w: number,
    h: number
  ) {
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1;
    // Title-safe 90% frame
    ctx.strokeRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
    // Center crosshair
    ctx.beginPath();
    ctx.moveTo(w / 2 - 10, h / 2);
    ctx.lineTo(w / 2 + 10, h / 2);
    ctx.moveTo(w / 2, h / 2 - 10);
    ctx.lineTo(w / 2, h / 2 + 10);
    ctx.stroke();

    if (studioMode === "geopolitical") {
      // Tactical compass & coordinate ruler in corner
      ctx.strokeStyle = "rgba(234, 179, 8, 0.38)";
      ctx.beginPath();
      ctx.arc(46, 46, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(234, 179, 8, 0.8)";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText("N", 46, 22);
    }
    ctx.restore();
  }
}
