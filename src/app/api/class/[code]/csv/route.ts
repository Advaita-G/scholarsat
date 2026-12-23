import { classResults, getClass, teacherKeyOk } from "@/lib/classroom";
import { isClassCode, resultsCsv } from "@/lib/classroom-core";

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const cls = isClassCode(code) ? getClass(code) : null;
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!cls || !teacherKeyOk(code, key)) return new Response("Not found", { status: 404 });
  const csv = resultsCsv(classResults(code, cls.ids).students, cls.ids.length);
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="class-${code}.csv"`, "cache-control": "private, no-store", "referrer-policy": "no-referrer" } });
}
