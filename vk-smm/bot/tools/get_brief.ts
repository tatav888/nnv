import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { getBrief } from "../lib/store.js";

export default defineTool({
  description: "Return the saved SMM brief for this session.",
  effect: "read",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    const brief = await getBrief(ctx.host.kv, ctx.session.id);
    if (!brief) return { ok: false, error: "Brief not found. Call save_brief first." };
    return { ok: true, brief };
  },
});
