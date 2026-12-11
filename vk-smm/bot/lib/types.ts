export type PostStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "scheduled"
  | "published"
  | "failed"
  | "rejected";

export type Brief = {
  niche: string;
  audience: string;
  goal: string;
  rubrics: string[];
  style: string;
  websiteUrl?: string;
  vkCommunityUrl: string;
  vkGroupId?: string;
  notes?: string;
  factsFromSite?: string[];
  offersFromCommunity?: string[];
};

export type PlanItem = {
  postId: string;
  date: string;
  time?: string;
  topic: string;
  mainIdea: string;
  imageIdea: string;
  rubric?: string;
};

export type PlanState = {
  approved: boolean;
  approvedAt?: string;
  items: PlanItem[];
};

export type Post = PlanItem & {
  status: PostStatus;
  text?: string;
  imageUrl?: string;
  imageFileRef?: string;
  publishMode?: "now" | "scheduled";
  scheduledAt?: string;
  vkPostId?: string;
  vkUrl?: string;
  lastError?: string;
  revisionNotes?: string[];
};

export type PostIndex = {
  postIds: string[];
};
