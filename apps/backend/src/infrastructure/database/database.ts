import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import type { CompiledQuery } from "kysely";
import { apiError } from "../../api-errors.ts";
import { executeD1, executeD1Batch } from "./d1.client.ts";
import { queries } from "./schema.ts";

@Injectable()
export class Database {
  query<Row>(query: CompiledQuery<Row>): Promise<Row[]> {
    return this.execute(() => executeD1(query));
  }

  batch<const Queries extends readonly CompiledQuery[]>(queries: Queries) {
    return this.execute(() => executeD1Batch(queries));
  }

  private async execute<Result>(
    operation: () => Promise<Result>,
  ): Promise<Result> {
    try {
      return await operation();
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
      const [row] = await this.query(
        queries.selectNoFrom((eb) => eb.val(1).as("ready")).compile(),
      );
      if (row?.ready === 1) return { status: "ok" };
    } catch {
      // Preserve the health endpoint response for unavailable databases.
    }
    throw new ServiceUnavailableException({ status: "unavailable" });
  }
}
