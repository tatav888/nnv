import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { putBrief } from "../lib/store.js";

export default defineTool({
  description:
    "Save or update the SMM brief (niche, audience, goal, rubrics, style, site, VK community).",
  effect: "write",
  inputSchema: z.object({
    niche: z.string().min(1),
    audience: z.string().min(1),
    goal: z.string().min(1),
    rubrics: z.array(z.string().min(1)).min(1),
    style: z.string().min(1),
    websiteUrl: z.string().optional(),
    vkCommunityUrl: z.string().min(1),
    vkGroupId: z.string().optional(),
    notes: z.string().optional(),
    factsFromSite: z.array(z.string()).optional(),
    offersFromCommunity: z.array(z.string()).optional(),
  }),
  async execute(input, ctx) {
    const brief = {
      niche: input.niche,
      audience: input.audience,
      goal: input.goal,
      rubrics: input.rubrics,
      style: input.style,
      websiteUrl: input.websiteUrl,
      vkCommunityUrl: input.vkCommunityUrl,
      vkGroupId: input.vkGroupId,
      notes: input.notes,
      factsFromSite: input.factsFromSite,
      offersFromCommunity: input.offersFromCommunity,
    };
    await putBrief(ctx.host.kv, ctx.session.id, brief);
    return { ok: true, brief };
  },
});
