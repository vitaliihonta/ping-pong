import { request } from "@/shared/api/request";
import type { Profile, ProfileUpdate } from "../model/player";

export function updateProfile(body: ProfileUpdate) {
  return request<{ player: Profile }>("me/profile", { body });
}
