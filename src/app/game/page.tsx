import type { Metadata } from "next";
import { GameStage } from "@/components/game-stage";
import { readCharacterManifest } from "@/game/manifest";

export const metadata: Metadata = {
  title: "المسافر — خشبة ثلاثية الأبعاد | Rakan WS",
  description: "المسافر على الخشبة: مشي مقاس من الأصل نفسه، كاميرا سينمائية، وظل وقدم تُغرس حيث تنتهي الخطوة.",
};

export default function GamePage() {
  const manifest = readCharacterManifest();
  return <GameStage manifest={manifest} />;
}
