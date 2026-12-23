import { NextResponse } from "next/server";
import { AI_CRAWLER_AGENT } from "@/lib/ai-crawlers";

export function middleware(request: Request) {
  if (!AI_CRAWLER_AGENT.test(request.headers.get("user-agent") ?? "")) return NextResponse.next();
  return new Response("Automated access is restricted.", {
    status: 403,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export const config = {
  matcher: ["/", "/practice/:path*", "/tutor", "/vocab/:path*", "/daily/:path*", "/api/q/:path*", "/api/attempt", "/api/vocab/:path*", "/sat", "/sat/:path*", "/api/offline-pack"],
};
