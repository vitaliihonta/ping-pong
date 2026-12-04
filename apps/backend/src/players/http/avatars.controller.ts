import {
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Param,
  Post,
  StreamableFile,
} from "@nestjs/common";
import { identityHeader } from "../../identity.ts";
import { AvatarsService } from "../avatars.service.ts";

@Controller()
export class AvatarsController {
  constructor(
    @Inject(AvatarsService) private readonly avatars: AvatarsService,
  ) {}

  @Post("me/avatar")
  uploadAvatar(
    @Headers(identityHeader) identity: string | undefined,
    @Body() body: unknown,
  ) {
    return this.avatars.uploadAvatar(identity, body);
  }

  @Post("me/avatar/remove")
  removeAvatar(@Headers(identityHeader) identity: string | undefined) {
    return this.avatars.removeAvatar(identity);
  }

  @Get("players/:id/avatar/:version")
  async readAvatar(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
    @Param("version") version: string,
  ) {
    return new StreamableFile(
      await this.avatars.readAvatar(identity, id, version),
      {
        type: "image/webp",
      },
    );
  }
}
