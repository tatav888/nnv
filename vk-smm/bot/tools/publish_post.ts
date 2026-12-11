import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { getBrief, getPlan, getPost, putPost } from "../lib/store.js";
import { isVkDryRun, publishWallPost, toUnixSeconds } from "../lib/vk.js";

export default defineTool({
  description:
    "Publish an approved post to VK wall now or scheduled. Requires confirm=true and gate B approval. Idempotent if already published.",
  effect: "idempotent",
  inputSchema: z.object({
    postId: z.string().min(1),
    mode: z.enum(["now", "scheduled"]),
    confirm: z.boolean(),
    scheduledAt: z.string().optional(),
  }),
  async execute({ postId, mode, confirm, scheduledAt }, ctx) {
    if (!confirm) {
      return { ok: false, error: "confirm must be true. Refuse publish without explicit human ok." };
    }

    const brief = await getBrief(ctx.host.kv, ctx.session.id);
    if (!brief) return { ok: false, error: "Brief missing." };

    const plan = await getPlan(ctx.host.kv, ctx.session.id);
    if (!plan?.approved) {
      return { ok: false, error: "Plan is not approved (gate A)." };
    }

    const post = await getPost(ctx.host.kv, ctx.session.id, postId);
    if (!post) return { ok: false, error: `Unknown postId ${postId}.` };

    if (post.vkPostId && (post.status === "published" || post.status === "scheduled")) {
      return {
        ok: true,
        idempotent: true,
        dryRun: isVkDryRun(),
        post,
        message: "Already published/scheduled; no duplicate VK call.",
      };
    }

    if (post.status !== "approved") {
      return {
        ok: false,
        error: `Post status is ${post.status}. Approve this postId first (gate B).`,
      };
    }
    if (!post.text?.trim()) {
      return { ok: false, error: "Post text is empty." };
    }

    let publishDateUnix: number | undefined;
    let scheduledIso = scheduledAt;
    if (mode === "scheduled") {
      scheduledIso =
        scheduledAt ||
        `${post.date}T${post.time ?? "12:00"}:00+03:00`;
      try {
        publishDateUnix = toUnixSeconds(scheduledIso);
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : "Invalid scheduledAt",
        };
      }
      const nowUnix = Math.floor(Date.now() / 1000);
      if (publishDateUnix <= nowUnix + 60) {
        return { ok: false, error: "scheduledAt must be in the future (VK publish_date)." };
      }
    }

    let imageBytes: Uint8Array | undefined;
    let imageContentType: string | undefined;
    let imageFileName: string | undefined;

    if (post.imageUrl?.startsWith("http")) {
      try {
        const response = await fetch(post.imageUrl);
        if (response.ok) {
          imageBytes = new Uint8Array(await response.arrayBuffer());
          imageContentType = response.headers.get("content-type") ?? "image/png";
          imageFileName = `${postId}.png`;
        }
      } catch {
        // Text-only publish is allowed if image fetch fails.
      }
    }

    if (!imageBytes && post.imageFileRef) {
      const svg = await ctx.host.files.readBytes(post.imageFileRef, { scope: "session" });
      if (svg) {
        imageBytes = svg;
        imageContentType = "image/svg+xml";
        imageFileName = `${postId}.svg`;
      }
    }

    try {
      const result = await publishWallPost({
        message: post.text,
        publishDateUnix,
        imageBytes,
        imageContentType,
        imageFileName,
      });

      const next = {
        ...post,
        publishMode: mode,
        scheduledAt: mode === "scheduled" ? scheduledIso : undefined,
        status: mode === "scheduled" ? ("scheduled" as const) : ("published" as const),
        vkPostId: result.postId,
        vkUrl: result.url,
        lastError: undefined,
      };
      await putPost(ctx.host.kv, ctx.session.id, next);

      return {
        ok: true,
        dryRun: result.dryRun,
        post: next,
        vk: result,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "VK publish failed";
      const failed = {
        ...post,
        status: "failed" as const,
        lastError: message,
      };
      await putPost(ctx.host.kv, ctx.session.id, failed);
      return { ok: false, error: message, post: failed };
    }
  },
});
