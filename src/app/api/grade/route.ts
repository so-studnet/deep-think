import { handleGrade } from "@/lib/server/grade-handler";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const r = await handleGrade(body, {
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    GROQ_MODEL: process.env.GROQ_MODEL,
  });
  return Response.json(r.body, { status: r.status });
}
