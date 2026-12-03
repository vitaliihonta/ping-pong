import {
  type ArgumentsHost,
  BadRequestException,
  Catch,
  HttpException,
  ValidationPipe,
} from "@nestjs/common";

import { BaseExceptionFilter } from "@nestjs/core";

@Catch(BadRequestException)
export class ApiBadRequestFilter extends BaseExceptionFilter<BadRequestException> {
  override catch(exception: BadRequestException, host: ArgumentsHost) {
    const body = exception.getResponse();
    super.catch(
      typeof body === "object" && "code" in body
        ? exception
        : apiError(400, "INVALID_INPUT", "Provide a valid JSON request body."),
      host,
    );
  }
}

export function apiError(status: number, code: string, message: string) {
  return new HttpException({ code, message }, status);
}

export const apiValidation = new ValidationPipe({
  transform: true,
  whitelist: true,
  exceptionFactory: (errors) =>
    new BadRequestException({
      code: "INVALID_INPUT",
      message:
        errors
          .flatMap((error) => Object.values(error.constraints ?? {}))
          .join(". ") || "Provide a valid JSON request body.",
    }),
});
