import { describe, expect, it } from "vitest";
import { getSupabaseDbSchema } from "./env";

describe("Supabase schema switch", () => {
  it("defaults to public and rejects anything that is not a schema name", () => {
    expect(getSupabaseDbSchema({})).toBe("public");
    expect(getSupabaseDbSchema({ SUPABASE_DB_SCHEMA: "lyrixis" })).toBe("lyrixis");
    expect(getSupabaseDbSchema({ SUPABASE_DB_SCHEMA: "lyrixis;drop schema public" })).toBe("public");
    expect(getSupabaseDbSchema({ NEXT_PUBLIC_SUPABASE_DB_SCHEMA: "lyrixis" })).toBe("lyrixis");
  });
});
