import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import type { CompiledQuery } from "kysely";
import { executeD1 } from "./d1.ts";
import { queriesFor } from "./queries.ts";

@Injectable()
export class Database {
  async query<Row>(query: CompiledQuery<Row>): Promise<Row[]> {
    try {
      return await executeD1(query);
    } catch {
      throw new ServiceUnavailableException({ status: "unavailable" });
    }
  }

  async health(): Promise<{ status: "ok" }> {
    const [row] = await this.query(queriesFor.health().compile());
    if (Number(row?.ready) !== 1) {
      throw new ServiceUnavailableException({ status: "unavailable" });
    }
    return { status: "ok" };
  }
}
