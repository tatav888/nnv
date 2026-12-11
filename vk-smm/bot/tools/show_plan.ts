import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { getPlan } from "../lib/store.js";

export default defineTool({
  description: "Return the current week content plan for human review.",
  effect: "read",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    const plan = await getPlan(ctx.host.kv, ctx.session.id);
    if (!plan) return { ok: false, error: "Plan not found. Call generate_week_plan first." };
    return {
      ok: true,
      approved: plan.approved,
      approvedAt: plan.approvedAt,
      items: plan.items,
    };
  },
});
