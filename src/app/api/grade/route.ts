import { handleGrade } from "@/lib/server/grade-handler";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const r = await handleGrade(body, request.headers.get("x-app-passcode"), {
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    GROQ_MODEL: process.env.GROQ_MODEL,
    APP_PASSCODE: process.env.APP_PASSCODE,
  });
  return Response.json(r.body, { status: r.status });
}
