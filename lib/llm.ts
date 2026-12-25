import type { TrendingRepo } from "@/types/repo";

export function isLlmConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

/**
 * 可选：配置 OPENAI_API_KEY 后为 Top 20 生成一句话中文点评。
 * 支持任意 OpenAI 兼容接口（OPENAI_BASE_URL / OPENAI_MODEL）。
 * 未配置或调用失败时静默返回 null，绝不阻塞主榜单。
 */
export async function generateTopComments(
  repos: TrendingRepo[]
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey || repos.length === 0) return result;

  const baseUrl = (
    process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1"
  ).replace(/\/+$/, "");
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  const top20 = repos.slice(0, 20).map((r) => ({
    fullName: r.fullName,
    desc: r.description ?? "",
    lang: r.language ?? "未知",
    stars: r.stars,
    periodStars: r.periodStars,
  }));

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "你是资深开源技术编辑。请为每个 GitHub 项目生成一句简洁犀利的中文点评（18-32字，点出核心价值或爆火原因，不夸张不堆词）。返回 JSON 对象：{\"comments\": {\"owner/repo\": \"点评\"}}。",
          },
          {
            role: "user",
            content: JSON.stringify(top20),
          },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) return result;
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) return result;

    const parsed = JSON.parse(content) as { comments?: Record<string, string> };
    if (parsed?.comments && typeof parsed.comments === "object") {
      for (const [k, v] of Object.entries(parsed.comments)) {
        if (typeof v === "string" && v.trim()) {
          result.set(k.toLowerCase(), v.trim().slice(0, 60));
        }
      }
    }
  } catch {
    // Optional enhancement: swallow errors cleanly
  } finally {
    clearTimeout(timeout);
  }

  return result;
}
