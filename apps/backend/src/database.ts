import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import type { CompiledQuery } from "kysely";
import { apiError } from "./api-errors.ts";
import { executeD1 } from "./d1.ts";
import { queriesFor } from "./queries.ts";

@Injectable()
export class Database {
  async query<Row>(query: CompiledQuery<Row>): Promise<Row[]> {
    try {
      return await executeD1(query);
    } catch {
      throw apiError(
        503,
        "DATABASE_UNAVAILABLE",
        "The database is temporarily unavailable.",
      );
    }
  }

  async health(): Promise<{ status: "ok" }> {
    try {
      const [row] = await this.query(queriesFor.health().compile());
      if (row?.ready === 1) return { status: "ok" };
    } catch {
      // Preserve the health endpoint response for unavailable databases.
    }
    throw new ServiceUnavailableException({ status: "unavailable" });
  }
}
