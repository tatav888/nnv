import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { buildPostSvg } from "../lib/image.js";
import { getBrief, getPost, putPost } from "../lib/store.js";

export default defineTool({
  description:
    "Generate an MVP visual for a post (SVG card + PNG placeholder URL) from imageIdea/topic.",
  effect: "write",
  inputSchema: z.object({
    postId: z.string().min(1),
    imageIdea: z.string().optional(),
  }),
  async execute({ postId, imageIdea }, ctx) {
    const post = await getPost(ctx.host.kv, ctx.session.id, postId);
    if (!post) return { ok: false, error: `Unknown postId ${postId}.` };

    const brief = await getBrief(ctx.host.kv, ctx.session.id);
    const idea = imageIdea?.trim() || post.imageIdea;
    const svg = buildPostSvg({
      topic: post.topic,
      imageIdea: idea,
      niche: brief?.niche,
    });

    const fileRef = `images/${postId}.svg`;
    await ctx.host.files.write(fileRef, svg, { scope: "session" });

    const label = encodeURIComponent(post.topic.slice(0, 40));
    const imageUrl = `https://placehold.co/1080x1080/1b4332/F8F9FA/png?text=${label}`;

    const next = {
      ...post,
      imageIdea: idea,
      imageFileRef: fileRef,
      imageUrl,
      status: post.status === "approved" || post.status === "pending_approval" ? post.status : ("draft" as const),
    };
    await putPost(ctx.host.kv, ctx.session.id, next);

    return {
      ok: true,
      postId,
      imageFileRef: fileRef,
      imageUrl,
      note: "MVP visual: SVG stored in session files + PNG placeholder URL for preview/VK. External ART is phase 2.",
    };
  },
});
