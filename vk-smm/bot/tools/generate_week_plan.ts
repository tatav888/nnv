import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { getBrief, putPlan, putPost } from "../lib/store.js";
import type { Post } from "../lib/types.js";

const planItemSchema = z.object({
  postId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  topic: z.string().min(1),
  mainIdea: z.string().min(1),
  imageIdea: z.string().min(1),
  rubric: z.string().optional(),
});

export default defineTool({
  description:
    "Persist a 7-day content plan. Pass exactly 7 items you authored from the brief. Resets plan approval.",
  effect: "write",
  inputSchema: z.object({
    items: z.array(planItemSchema).length(7),
  }),
  async execute({ items }, ctx) {
    const brief = await getBrief(ctx.host.kv, ctx.session.id);
    if (!brief) {
      return { ok: false, error: "Brief missing. Call save_brief before generating a plan." };
    }

    const plan = {
      approved: false,
      items,
    };
    await putPlan(ctx.host.kv, ctx.session.id, plan);

    for (const item of items) {
      const post: Post = {
        ...item,
        time: item.time ?? "12:00",
        status: "draft",
      };
      await putPost(ctx.host.kv, ctx.session.id, post);
    }

    return {
      ok: true,
      planApproved: false,
      itemCount: items.length,
      items,
      nextStep: "Show the plan to the user and wait for explicit plan approval.",
    };
  },
});
