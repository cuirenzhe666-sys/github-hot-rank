import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { GitHubApiError, getTrendingData } from "@/lib/github";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const QuerySchema = z.object({
  period: z.enum(["daily", "weekly", "monthly"]).default("daily"),
  refresh: z.enum(["0", "1"]).optional().default("0"),
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const parsed = QuerySchema.safeParse({
    period: searchParams.get("period") ?? "daily",
    refresh: searchParams.get("refresh") ?? "0",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "无效的查询参数", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const data = await getTrendingData(parsed.data.period, {
      forceRefresh: parsed.data.refresh === "1",
    });

    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof GitHubApiError) {
      return NextResponse.json(
        {
          error: err.message,
          status: err.status,
          rateLimit: err.rateLimit,
        },
        { status: err.status >= 400 && err.status < 600 ? err.status : 503 }
      );
    }

    return NextResponse.json(
      {
        error: "服务端拉取 GitHub 数据时发生未知错误，请稍后重试",
        status: 500,
      },
      { status: 500 }
    );
  }
}
