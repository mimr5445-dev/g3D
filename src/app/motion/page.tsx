import { MotionStudio } from "@/components/motion/MotionStudio";
import "./motion.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Rakan Motion Studio — استوديو الحركة الحقيقية",
  description:
    "استوديو إخراج ثلاثي الأبعاد بحركات مفصلية حقيقية لـ 22 عظمة، وآليات فيزيائية، وصواريخ وانفجارات، وتوجيه باللمس، وسيناريو برمجي.",
};

export default function MotionStudioPage() {
  return <MotionStudio />;
}
