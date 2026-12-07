import { IsBoolean, IsInt, IsUUID, Max, Min } from "class-validator";

export class VoiceCommit {
  @IsUUID("4")
  sessionId!: string;

  @IsUUID("4")
  utteranceId!: string;
}

export class VoicePrepare extends VoiceCommit {
  @IsUUID("4")
  competitionId!: string;

  @IsUUID("4")
  gameId!: string;

  @IsUUID("4")
  accountId!: string;

  @IsBoolean()
  preview!: boolean;

  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  historyVersion!: number;
}
