import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { getPost, putPost } from "../lib/store.js";

export default defineTool({
  description:
    "Gate B: approve a specific postId after the human says ok for that post. Required before publish_post.",
  effect: "write",
  inputSchema: z.object({
    postId: z.string().min(1),
    confirm: z.boolean(),
  }),
  async execute({ postId, confirm }, ctx) {
    if (!confirm) {
      return { ok: false, error: "Set confirm=true only after explicit human approval for this postId." };
    }
    const post = await getPost(ctx.host.kv, ctx.session.id, postId);
    if (!post) return { ok: false, error: `Unknown postId ${postId}.` };
    if (post.status !== "pending_approval" && post.status !== "approved") {
      return {
        ok: false,
        error: `Post status is ${post.status}. Submit for approval first (pending_approval).`,
      };
    }
    if (!post.text?.trim()) {
      return { ok: false, error: "Cannot approve a post without text." };
    }

    const next = { ...post, status: "approved" as const, lastError: undefined };
    await putPost(ctx.host.kv, ctx.session.id, next);
    return {
      ok: true,
      post: next,
      nextStep: "Call publish_post with confirm=true and mode now|scheduled.",
    };
  },
});
