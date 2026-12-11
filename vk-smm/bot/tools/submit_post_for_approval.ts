import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { getPost, putPost } from "../lib/store.js";

export default defineTool({
  description:
    "Mark a drafted post as pending_approval so the human can review text + image + schedule.",
  effect: "write",
  inputSchema: z.object({
    postId: z.string().min(1),
  }),
  async execute({ postId }, ctx) {
    const post = await getPost(ctx.host.kv, ctx.session.id, postId);
    if (!post) return { ok: false, error: `Unknown postId ${postId}.` };
    if (!post.text?.trim()) {
      return { ok: false, error: "Post text is empty. Call save_post_draft first." };
    }
    if (post.status === "published" || post.status === "scheduled") {
      return { ok: false, error: `Post is already ${post.status}.` };
    }

    const next = { ...post, status: "pending_approval" as const, lastError: undefined };
    await putPost(ctx.host.kv, ctx.session.id, next);
    return {
      ok: true,
      post: next,
      reviewCard: {
        postId: next.postId,
        date: next.date,
        time: next.time ?? "12:00",
        topic: next.topic,
        text: next.text,
        imageIdea: next.imageIdea,
        imageUrl: next.imageUrl,
        imageFileRef: next.imageFileRef,
        status: next.status,
      },
    };
  },
});
