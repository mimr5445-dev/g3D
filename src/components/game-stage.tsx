"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Footprints,
  Gauge,
  Pause,
  Play,
  Ruler,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { RakanScene } from "@/game/scene";
import { STAGES, STAGE_WALK_SPEED, MEASURED_WALK_SPEED, CLIP, type SceneStats, type StageId } from "@/game/constants";
import type { CharacterManifest } from "@/game/manifest";
import "@/app/game/game.css";

const CAMERA_LABELS = { follow: "تتبع خلفي", cinematic: "دوران سينمائي", close: "قريبة" } as const;
type CameraMode = keyof typeof CAMERA_LABELS;

export function GameStage({ manifest }: { manifest: CharacterManifest | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<RakanScene | null>(null);
  const [stage, setStage] = useState<StageId>("harbour");
  const [camera, setCamera] = useState<CameraMode>("follow");
  const [walking, setWalking] = useState(false);
  const [stats, setStats] = useState<SceneStats | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [panel, setPanel] = useState<"none" | "audit">("none");

  // Quality is a device decision, not a preference: a phone gets half the pixel budget and no
  // MSAA rather than a slideshow. Read once on mount so the scene rebuild on stage change keeps
  // the same tier.
  const quality = useMemo(() => {
    if (typeof window === "undefined") return 1;
    const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
    const narrow = window.innerWidth < 720;
    const cores = navigator.hardwareConcurrency ?? 4;
    return coarse || narrow || cores <= 4 ? 0.6 : 1;
  }, []);
  const reducedMotion = useMemo(
    () => typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false),
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let scene: RakanScene;
    try {
      scene = new RakanScene({ canvas, stage, quality, still: reducedMotion });
    } catch (error) {
      // defer out of the effect body: a renderer failure is an external-system event, and
      // setting state synchronously here would cascade a render
      const message = error instanceof Error ? error.message : String(error);
      queueMicrotask(() => setFatal(message));
      return;
    }
    sceneRef.current = scene;
    const timer = window.setInterval(() => setStats(scene.stats()), 400);
    return () => {
      window.clearInterval(timer);
      scene.dispose();
      sceneRef.current = null;
    };
    // the scene is rebuilt when the stage changes; quality and motion tier are read once on
    // mount, so they are intentionally not dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  useEffect(() => {
    sceneRef.current?.setCameraMode(camera);
  }, [camera]);

  const toggleWalk = useCallback(() => {
    setWalking((on) => {
      sceneRef.current?.walk(!on);
      return !on;
    });
  }, []);

  const clips = useMemo(() => {
    if (manifest) return manifest.clips;
    return Object.values(CLIP).map((clip) => ({ name: clip.name, seconds: clip.seconds, loop: clip.loop }));
  }, [manifest]);

  if (fatal) {
    return (
      <div className="game-fatal">
        <TriangleAlert size={20} />
        <p>تعذّر تشغيل WebGL على هذا الجهاز: {fatal}</p>
        <p className="game-fatal-hint">المتصفح يحتاج دعماً للرسوم ثلاثية الأبعاد. النسخة الأصلية لأندرويد تعمل بلا WebView.</p>
      </div>
    );
  }

  return (
    <div className="game-shell">
      <div className="game-view">
        <canvas ref={canvasRef} className="game-canvas" aria-label="خشبة المسافر ثلاثية الأبعاد" />

        <div className="game-top">
          <Link href="/studio" className="game-back" aria-label="العودة إلى الاستوديو">
            <ArrowRight size={14} />
            <span>الاستوديو</span>
          </Link>
          <div className="game-badges">
            <span className={`game-badge ${stats?.status === "ready" ? "ok" : stats?.status === "failed" ? "bad" : ""}`}>
              {stats?.status === "ready" ? "الأصل محمّل" : stats?.status === "failed" ? "فشل التحميل" : "يحمّل…"}
            </span>
            <span className="game-badge">
              <Gauge size={11} /> {stats?.fps ?? 0} إطار/ث
            </span>
          </div>
        </div>

        <div className="game-hud">
          <p className="game-title">المسافر</p>
          <p className="game-sub">
            {stats?.characters
              ? `${stats.sourceTriangles.toLocaleString("en-US")} مثلث من الأصل · ${stats.faceTriangles.toLocaleString("en-US")} للوجه · ${clips.length} مقاطع`
              : "بانتظار تحميل الهيكل"}
          </p>
        </div>

        <div className="game-dock">
          <button className={`game-primary ${walking ? "on" : ""}`} onClick={toggleWalk} aria-label={walking ? "أوقف المشي" : "ابدأ المشي"}>
            {walking ? <Pause size={17} /> : <Play size={17} />}
            <span>{walking ? "أوقف" : "امشِ"}</span>
          </button>
          <div className="game-segment" role="group" aria-label="زاوية الكاميرا">
            {(Object.keys(CAMERA_LABELS) as CameraMode[]).map((mode) => (
              <button key={mode} className={camera === mode ? "on" : ""} onClick={() => setCamera(mode)} aria-pressed={camera === mode}>
                <Camera size={12} />
                {CAMERA_LABELS[mode]}
              </button>
            ))}
          </div>
        </div>

        <div className="game-stages" role="group" aria-label="الخشبة">
          {STAGES.map((entry) => (
            <button
              key={entry.id}
              className={stage === entry.id ? "on" : ""}
              onClick={() => {
                setWalking(false);
                setStage(entry.id);
              }}
              aria-pressed={stage === entry.id}
            >
              {entry.name}
            </button>
          ))}
        </div>
      </div>

      <section className="game-readout" aria-label="قراءات الحركة">
        <header>
          <Sparkles size={13} />
          <h2>قياس الحركة</h2>
          <button onClick={() => setPanel(panel === "audit" ? "none" : "audit")} aria-expanded={panel === "audit"}>
            {panel === "audit" ? "أخفِ الفحص" : "تقرير دقة الأصل"}
          </button>
        </header>
        <dl>
          <div>
            <dt>
              <Footprints size={12} /> موضع المقطع
            </dt>
            <dd>{stats ? `${stats.clipTime.toFixed(2)}ث` : "—"}</dd>
          </div>
          <div>
            <dt>
              <Ruler size={12} /> سرعة المسرح
            </dt>
            <dd>{stats?.walking ? `${STAGE_WALK_SPEED.toFixed(2)} م/ث` : "واقف"}</dd>
          </div>
          <div>
            <dt>خطوات مسجّلة</dt>
            <dd>{stats?.footPlantCount ?? 0}</dd>
          </div>
          <div>
            <dt>سرعة الأصل المقاسة</dt>
            <dd>{MEASURED_WALK_SPEED.toFixed(2)} م/ث</dd>
          </div>
        </dl>
        <p className="game-note">
          الحركة منقولة بسرعة مشتقة من الأصل نفسه: ‎{MEASURED_WALK_SPEED.toFixed(2)}‎ م/ث في المقطع تعني زمنًا مضغوطًا بنسبة{" "}
          {Math.round((STAGE_WALK_SPEED / MEASURED_WALK_SPEED) * 100)}٪ على الخشبة — القدم تُغرس حيث تنتهي الخطوة، بلا انزلاق.
        </p>

        {panel === "audit" ? (
          <div className="game-audit">
            {manifest ? (
              <>
                <p>
                  المصدر: <b dir="ltr">{manifest.source}</b> — {manifest.generator} · {manifest.triangles.toLocaleString("en-US")} مثلث ·{" "}
                  {manifest.bones} عظمة · ارتفاع {manifest.heightMeters} م
                </p>
                <ul>
                  {manifest.repairs.map((repair) => (
                    <li key={repair}>{repair}</li>
                  ))}
                </ul>
                {manifest.gaps.length ? (
                  <>
                    <p className="game-audit-gaps-label">ما لم يُصلَح في الملف، وعالجه المشهد:</p>
                    <ul className="game-audit-gaps">
                      {manifest.gaps.map((gap) => (
                        <li key={gap}>{gap}</li>
                      ))}
                    </ul>
                  </>
                ) : null}
                <p className="game-audit-measured">
                  مقاسات من الملف: انتقال مدمج {Math.abs(manifest.measured.bakedTravelMeters).toFixed(2)} م · دورة الخطوة{" "}
                  {manifest.measured.stridePeriodSeconds}ث · سرعة أصلية {Math.abs(manifest.measured.bakedTravelSpeed).toFixed(2)} م/ث
                </p>
              </>
            ) : (
              <p>
                لا يوجد ملف قياس بجانب النموذج. شغّل <code dir="ltr">node scripts/prepare-character.mjs</code> لتوليده.
              </p>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
