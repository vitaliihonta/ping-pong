import "reflect-metadata";
import { fileURLToPath } from "node:url";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.ts";

const app = await NestFactory.create<NestExpressApplication>(AppModule);
app.setGlobalPrefix("api");
app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
app.useStaticAssets(fileURLToPath(new URL("../../web/dist/", import.meta.url)));
app.enableShutdownHooks();
await app.listen(Number(process.env.PORT ?? 3000));
