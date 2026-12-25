import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { GitHubApiError, getRepoDetail } from "@/lib/github";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const QuerySchema = z.object({
  periodStars: z.coerce.number().finite().min(0).max(10000000).optional(),
  period: z.enum(["daily", "weekly", "monthly"]).optional().default("daily"),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ owner: string; repo: string }> }
) {
  const { owner, repo } = await context.params;
  const { searchParams } = new URL(request.url);
  const parsed = QuerySchema.safeParse({
    periodStars: searchParams.get("delta") ?? undefined,
    period: searchParams.get("period") ?? "daily",
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "无效的查询参数" }, { status: 400 });
  }

  try {
    const data = await getRepoDetail(owner, repo, {
      periodStars: parsed.data.periodStars,
      period: parsed.data.period,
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
      { error: "服务端获取仓库详情失败，请稍后重试", status: 500 },
      { status: 500 }
    );
  }
}
