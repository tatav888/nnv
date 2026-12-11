export type VkConfig = {
  accessToken: string;
  groupId: string;
  apiVersion: string;
};

export type VkWallPostResult = {
  dryRun: boolean;
  postId: string;
  url: string;
  ownerId: number;
};

export type VkPublishInput = {
  message: string;
  publishDateUnix?: number;
  imageBytes?: Uint8Array;
  imageContentType?: string;
  imageFileName?: string;
};

function envFlag(name: string): boolean {
  const value = process.env[name];
  return value === "1" || value === "true" || value === "yes";
}

export function isVkDryRun(): boolean {
  if (envFlag("VK_DRY_RUN")) return true;
  if (!process.env.VK_ACCESS_TOKEN || !process.env.VK_GROUP_ID) return true;
  return false;
}

export function readVkConfig(): VkConfig | { error: string } {
  const accessToken = process.env.VK_ACCESS_TOKEN;
  const groupId = process.env.VK_GROUP_ID;
  if (!accessToken || !groupId) {
    return { error: "VK_ACCESS_TOKEN and VK_GROUP_ID are required for live publish" };
  }
  return {
    accessToken,
    groupId: String(groupId).replace(/^-/, ""),
    apiVersion: process.env.VK_API_VERSION ?? "5.199",
  };
}

function wallUrl(groupId: string, postId: string | number): string {
  return `https://vk.com/wall-${groupId}_${postId}`;
}

async function vkMethod<T>(
  config: VkConfig,
  method: string,
  params: Record<string, string | number | undefined>,
): Promise<T> {
  const body = new URLSearchParams();
  body.set("access_token", config.accessToken);
  body.set("v", config.apiVersion);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    body.set(key, String(value));
  }
  const response = await fetch(`https://api.vk.com/method/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const json = (await response.json()) as { response?: T; error?: { error_msg?: string; error_code?: number } };
  if (json.error) {
    throw new Error(`VK ${method}: ${json.error.error_msg ?? "unknown error"} (${json.error.error_code ?? "?"})`);
  }
  if (json.response === undefined) {
    throw new Error(`VK ${method}: empty response`);
  }
  return json.response;
}

async function uploadWallPhoto(config: VkConfig, image: Uint8Array, contentType: string, fileName: string): Promise<string> {
  const ownerId = -Number(config.groupId);
  const uploadServer = await vkMethod<{ upload_url: string }>(config, "photos.getWallUploadServer", {
    group_id: Number(config.groupId),
  });
  const form = new FormData();
  const bytes = Uint8Array.from(image);
  form.append("photo", new Blob([bytes.buffer], { type: contentType }), fileName);
  const uploadResponse = await fetch(uploadServer.upload_url, { method: "POST", body: form });
  const uploadJson = (await uploadResponse.json()) as {
    server?: number;
    photo?: string;
    hash?: string;
    error?: string;
  };
  if (!uploadJson.server || !uploadJson.photo || !uploadJson.hash) {
    throw new Error(`VK photo upload failed: ${uploadJson.error ?? "missing fields"}`);
  }
  const saved = await vkMethod<Array<{ id: number; owner_id: number }>>(config, "photos.saveWallPhoto", {
    group_id: Number(config.groupId),
    server: uploadJson.server,
    photo: uploadJson.photo,
    hash: uploadJson.hash,
  });
  const photo = saved[0];
  if (!photo) throw new Error("VK photos.saveWallPhoto returned no photo");
  void ownerId;
  return `photo${photo.owner_id}_${photo.id}`;
}

export async function publishWallPost(input: VkPublishInput): Promise<VkWallPostResult> {
  if (isVkDryRun()) {
    const groupId = process.env.VK_GROUP_ID?.replace(/^-/, "") || "0";
    const fakeId = `dry-${Date.now()}`;
    return {
      dryRun: true,
      postId: fakeId,
      url: wallUrl(groupId === "0" ? "dryrun" : groupId, fakeId),
      ownerId: groupId === "0" ? 0 : -Number(groupId),
    };
  }

  const config = readVkConfig();
  if ("error" in config) throw new Error(config.error);

  const ownerId = -Number(config.groupId);
  let attachments: string | undefined;
  if (input.imageBytes && input.imageBytes.byteLength > 0) {
    attachments = await uploadWallPhoto(
      config,
      input.imageBytes,
      input.imageContentType ?? "image/svg+xml",
      input.imageFileName ?? "post.svg",
    );
  }

  const response = await vkMethod<{ post_id: number }>(config, "wall.post", {
    owner_id: ownerId,
    from_group: 1,
    message: input.message,
    attachments,
    publish_date: input.publishDateUnix,
  });

  return {
    dryRun: false,
    postId: String(response.post_id),
    url: wallUrl(config.groupId, response.post_id),
    ownerId,
  };
}

export function toUnixSeconds(isoOrDateTime: string): number {
  const ms = Date.parse(isoOrDateTime);
  if (Number.isNaN(ms)) {
    throw new Error(`Invalid datetime: ${isoOrDateTime}`);
  }
  return Math.floor(ms / 1000);
}
