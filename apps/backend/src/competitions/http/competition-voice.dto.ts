import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { type VoiceLanguage, voiceLanguages } from "../voice-commands.ts";

export class VoiceCommit {
  @IsUUID("4")
  sessionId!: string;

  @IsUUID("4")
  utteranceId!: string;
}

class VoiceAlias {
  @IsUUID("4")
  playerId!: string;

  @IsString()
  @MaxLength(160)
  names!: string;
}

export class VoicePrepare extends VoiceCommit {
  @IsUUID("4")
  competitionId!: string;

  @IsUUID("4")
  gameId!: string;

  @IsUUID("4")
  accountId!: string;

  @IsIn(voiceLanguages)
  language!: VoiceLanguage;

  @IsBoolean()
  preview!: boolean;

  @IsBoolean()
  requirePrefix!: boolean;

  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  historyVersion!: number;

  @IsArray()
  @ArrayMaxSize(2)
  @ValidateNested({ each: true })
  @Type(() => VoiceAlias)
  aliases!: VoiceAlias[];
}
