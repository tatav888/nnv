import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { getPost, putPost } from "../lib/store.js";

export default defineTool({
  description: "Send a post back to draft/rejected with the human's revision notes.",
  effect: "write",
  inputSchema: z.object({
    postId: z.string().min(1),
    notes: z.string().min(1),
    reject: z.boolean().optional(),
  }),
  async execute({ postId, notes, reject }, ctx) {
    const post = await getPost(ctx.host.kv, ctx.session.id, postId);
    if (!post) return { ok: false, error: `Unknown postId ${postId}.` };
    if (post.status === "published" || post.status === "scheduled") {
      return { ok: false, error: `Cannot revise a ${post.status} post.` };
    }

    const revisionNotes = [...(post.revisionNotes ?? []), notes];
    const next = {
      ...post,
      status: reject ? ("rejected" as const) : ("draft" as const),
      revisionNotes,
      lastError: undefined,
    };
    await putPost(ctx.host.kv, ctx.session.id, next);
    return { ok: true, post: next };
  },
});
