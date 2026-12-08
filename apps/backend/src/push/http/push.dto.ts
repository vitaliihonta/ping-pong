import { Type } from "class-transformer";
import {
  IsNotEmpty,
  IsString,
  IsUrl,
  MaxLength,
  ValidateNested,
} from "class-validator";

export class PushKeys {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  p256dh!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  auth!: string;
}

export class PushEndpoint {
  @IsUrl({ protocols: ["https"], require_protocol: true })
  @MaxLength(1000)
  endpoint!: string;
}

export class NewPushSubscription extends PushEndpoint {
  @ValidateNested()
  @Type(() => PushKeys)
  keys!: PushKeys;
}
