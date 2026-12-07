export interface Player {
  id: string;
  displayName: string;
  avatarUrl?: string | null;
}

export type Profile = Player & { email: string; aliases: string[] };

export type ProfileUpdate = { displayName?: string; aliases?: string[] };
