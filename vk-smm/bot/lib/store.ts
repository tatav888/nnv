import type { ToolContext } from "@grok/agent-sdk/tools";
import type { Brief, PlanState, Post, PostIndex } from "./types.js";

type Kv = ToolContext["host"]["kv"];

function root(sessionId: string): string {
  return `smm:${sessionId}`;
}

export function briefKey(sessionId: string): string {
  return `${root(sessionId)}:brief`;
}

export function planKey(sessionId: string): string {
  return `${root(sessionId)}:plan`;
}

export function postKey(sessionId: string, postId: string): string {
  return `${root(sessionId)}:post:${postId}`;
}

export function indexKey(sessionId: string): string {
  return `${root(sessionId)}:posts:index`;
}

export async function getBrief(kv: Kv, sessionId: string): Promise<Brief | undefined> {
  const value = await kv.get(briefKey(sessionId));
  return value as Brief | undefined;
}

export async function putBrief(kv: Kv, sessionId: string, brief: Brief): Promise<void> {
  await kv.put(briefKey(sessionId), brief);
}

export async function getPlan(kv: Kv, sessionId: string): Promise<PlanState | undefined> {
  const value = await kv.get(planKey(sessionId));
  return value as PlanState | undefined;
}

export async function putPlan(kv: Kv, sessionId: string, plan: PlanState): Promise<void> {
  await kv.put(planKey(sessionId), plan);
}

export async function getPost(
  kv: Kv,
  sessionId: string,
  postId: string,
): Promise<Post | undefined> {
  const value = await kv.get(postKey(sessionId, postId));
  return value as Post | undefined;
}

export async function putPost(kv: Kv, sessionId: string, post: Post): Promise<void> {
  await kv.put(postKey(sessionId, post.postId), post);
  const index = (await kv.get(indexKey(sessionId))) as PostIndex | undefined;
  const postIds = new Set(index?.postIds ?? []);
  postIds.add(post.postId);
  await kv.put(indexKey(sessionId), { postIds: [...postIds] } satisfies PostIndex);
}

export async function listPosts(kv: Kv, sessionId: string): Promise<Post[]> {
  const index = (await kv.get(indexKey(sessionId))) as PostIndex | undefined;
  const ids = index?.postIds ?? [];
  const posts: Post[] = [];
  for (const id of ids) {
    const post = await getPost(kv, sessionId, id);
    if (post) posts.push(post);
  }
  return posts.sort((a, b) => `${a.date}T${a.time ?? ""}`.localeCompare(`${b.date}T${b.time ?? ""}`));
}
