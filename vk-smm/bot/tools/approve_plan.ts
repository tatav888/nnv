import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { getPlan, putPlan } from "../lib/store.js";

export default defineTool({
  description:
    "Gate A: mark the week content plan as approved after the human explicitly confirms it.",
  effect: "write",
  inputSchema: z.object({
    confirm: z.boolean(),
  }),
  async execute({ confirm }, ctx) {
    if (!confirm) {
      return { ok: false, error: "Set confirm=true only after the human approved the plan." };
    }
    const plan = await getPlan(ctx.host.kv, ctx.session.id);
    if (!plan) return { ok: false, error: "Plan not found." };
    if (plan.items.length === 0) return { ok: false, error: "Plan is empty." };

    const next = {
      ...plan,
      approved: true,
      approvedAt: new Date().toISOString(),
    };
    await putPlan(ctx.host.kv, ctx.session.id, next);
    return {
      ok: true,
      approved: true,
      approvedAt: next.approvedAt,
      itemCount: next.items.length,
      nextStep: "Draft post texts and images for approved topics, then submit each post for approval.",
    };
  },
});
