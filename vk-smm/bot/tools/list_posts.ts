import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { listPosts } from "../lib/store.js";

export default defineTool({
  description:
    "Status panel: list all posts with postId, date, topic, status, and VK URL when published.",
  effect: "read",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    const posts = await listPosts(ctx.host.kv, ctx.session.id);
    return {
      ok: true,
      count: posts.length,
      posts: posts.map((p) => ({
        postId: p.postId,
        date: p.date,
        time: p.time,
        topic: p.topic,
        status: p.status,
        vkUrl: p.vkUrl,
        lastError: p.lastError,
      })),
    };
  },
});
