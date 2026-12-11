import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { getPlan, getPost, putPost } from "../lib/store.js";

export default defineTool({
  description:
    "Save draft text and optional image fields for a planned post. Requires an approved plan.",
  effect: "write",
  inputSchema: z.object({
    postId: z.string().min(1),
    text: z.string().min(1),
    imageIdea: z.string().optional(),
    imageUrl: z.string().optional(),
    imageFileRef: z.string().optional(),
    time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  }),
  async execute(input, ctx) {
    const plan = await getPlan(ctx.host.kv, ctx.session.id);
    if (!plan?.approved) {
      return { ok: false, error: "Plan is not approved. Call approve_plan first (gate A)." };
    }

    const existing = await getPost(ctx.host.kv, ctx.session.id, input.postId);
    if (!existing) {
      return { ok: false, error: `Unknown postId ${input.postId}.` };
    }
    if (existing.status === "published" || existing.status === "scheduled") {
      return { ok: false, error: `Post ${input.postId} is already ${existing.status}.` };
    }

    const post = {
      ...existing,
      text: input.text,
      imageIdea: input.imageIdea ?? existing.imageIdea,
      imageUrl: input.imageUrl ?? existing.imageUrl,
      imageFileRef: input.imageFileRef ?? existing.imageFileRef,
      time: input.time ?? existing.time ?? "12:00",
      status: "draft" as const,
      lastError: undefined,
    };
    await putPost(ctx.host.kv, ctx.session.id, post);
    return { ok: true, post };
  },
});
