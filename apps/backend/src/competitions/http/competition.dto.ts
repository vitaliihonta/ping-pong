import { Transform } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsString,
  IsUUID,
} from "class-validator";

export class NewCompetition {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString({ message: "Enter a competition name." })
  @IsNotEmpty({ message: "Enter a competition name." })
  name!: string;

  @IsArray()
  @ArrayMinSize(2)
  @IsUUID("4", { each: true })
  playerIds!: string[];
}

export class NewCompetitionGame {
  @IsUUID("4")
  firstPlayerId!: string;

  @IsUUID("4")
  secondPlayerId!: string;

  @IsIn([11, 21])
  target!: number;
}

export class AwardPoint {
  @IsUUID("4")
  playerId!: string;

  @IsUUID("4")
  actionId!: string;
}
