import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { getBrief, putBrief } from "../lib/store.js";

export default defineTool({
  description:
    "MVP-light: fetch website text and extract short fact lines into the brief, or accept manually provided facts.",
  effect: "idempotent",
  inputSchema: z.object({
    websiteUrl: z.string().optional(),
    manualFacts: z.array(z.string()).optional(),
  }),
  async execute({ websiteUrl, manualFacts }, ctx) {
    const brief = await getBrief(ctx.host.kv, ctx.session.id);
    if (!brief) return { ok: false, error: "Brief missing. Call save_brief first." };

    if (manualFacts && manualFacts.length > 0) {
      const next = {
        ...brief,
        factsFromSite: manualFacts.map((f) => f.trim()).filter(Boolean).slice(0, 12),
      };
      await putBrief(ctx.host.kv, ctx.session.id, next);
      return { ok: true, source: "manual", factsFromSite: next.factsFromSite };
    }

    const url = websiteUrl || brief.websiteUrl;
    if (!url) {
      return {
        ok: false,
        error: "No websiteUrl. Pass websiteUrl or manualFacts, or ask the user to paste site facts.",
      };
    }

    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "vk-smm-agent/0.1" },
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) {
        return {
          ok: false,
          error: `Fetch failed with HTTP ${response.status}. Ask the user for manualFacts.`,
          websiteUrl: url,
        };
      }
      const html = await response.text();
      const text = html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      const facts = splitFacts(text).slice(0, 8);
      if (facts.length === 0) {
        return {
          ok: false,
          error: "Could not extract facts from the page. Ask the user for manualFacts.",
          websiteUrl: url,
        };
      }

      const next = { ...brief, websiteUrl: url, factsFromSite: facts };
      await putBrief(ctx.host.kv, ctx.session.id, next);
      return { ok: true, source: "website", websiteUrl: url, factsFromSite: facts };
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof Error
            ? `${error.message}. Ask the user to paste site facts via manualFacts.`
            : "Fetch failed. Ask for manualFacts.",
        websiteUrl: url,
      };
    }
  },
});

function splitFacts(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 40 && part.length <= 220)
    .slice(0, 12);
}
