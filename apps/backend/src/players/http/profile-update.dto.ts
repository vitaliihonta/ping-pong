import { Transform } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsString,
  Matches,
  ValidateIf,
} from "class-validator";

const trim = (value: unknown) =>
  typeof value === "string" ? value.trim() : value;

export class ProfileUpdate {
  @ValidateIf((_profile, value) => value !== undefined)
  @Transform(({ value }) => trim(value))
  @IsString({ message: "Display name must be text." })
  @Matches(/^[\s\S]{1,160}$/, {
    message: "Enter a display name of up to 160 characters.",
  })
  displayName?: string;

  @ValidateIf((_profile, value) => value !== undefined)
  @Transform(({ value }) => (Array.isArray(value) ? value.map(trim) : value))
  @IsArray({ message: "Aliases must be a list." })
  @ArrayMaxSize(5, { message: "You can save up to five aliases." })
  @IsString({ each: true, message: "Every alias must be text." })
  @Matches(/^[\s\S]{1,40}$/, {
    each: true,
    message: "Enter 1 to 40 characters for each alias.",
  })
  aliases?: string[];
}
