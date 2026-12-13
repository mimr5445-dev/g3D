import { compileTextPromptToScenario } from "@/studio/aiDirector";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { prompt?: string };
    const prompt = typeof body.prompt === "string" ? body.prompt : "";
    const report = compileTextPromptToScenario(prompt);
    return Response.json(report, { status: report.success ? 200 : 422 });
  } catch {
    return Response.json(
      {
        success: false,
        validation: {
          valid: false,
          errors: ["حدث خطأ أثناء تحليل الوصف النصي للمشهد."],
          warnings: [],
        },
      },
      { status: 500 }
    );
  }
}
