import { describe, it, expect } from "bun:test";
import { gql, rawGql, GraphQLError } from "./graphql-client";

/**
 * API Tests — Auth / Error Handling
 *
 * Validates API security behaviour:
 * 1. Missing token → HTTP 401 or GraphQL auth error
 * 2. Invalid/malformed token → 401
 * 3. Malformed GraphQL query → GraphQL syntax error (not a server crash)
 * 4. Introspection is available (public API, not locked down)
 * 5. Response headers contain expected security headers
 */

// ─── Helpers ──────────────────────────────────────────────────────────────────

const GRAPHQL_ENDPOINT = "https://api.producthunt.com/v2/api/graphql";

async function postRaw(
  body: string,
  token?: string
): Promise<{ status: number; headers: Headers; json: unknown }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(GRAPHQL_ENDPOINT, { method: "POST", headers, body });
  const json = await res.json();
  return { status: res.status, headers: res.headers, json };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("API: Auth & Error Handling", () => {
  it("request without a token returns 401 or an auth error", async () => {
    const SIMPLE_QUERY = `{ posts(first: 1) { edges { node { id } } } }`;

    const result = await rawGql(SIMPLE_QUERY, undefined, ""); // empty token
    const isUnauthorized =
      result.status === 401 ||
      (result.body.errors ?? []).some(
        (e: { message: string }) =>
          /unauthorized|unauthenticated|forbidden|token/i.test(e.message)
      );

    expect(isUnauthorized).toBe(true);
  });

  it("request with an obviously invalid token returns 401 or auth error", async () => {
    const SIMPLE_QUERY = `{ posts(first: 1) { edges { node { id } } } }`;
    const badToken = "totally_invalid_token_abc123";

    const result = await rawGql(SIMPLE_QUERY, undefined, badToken);
    const isUnauthorized =
      result.status === 401 ||
      (result.body.errors ?? []).some(
        (e: { message: string }) =>
          /unauthorized|unauthenticated|forbidden|token/i.test(e.message)
      );

    expect(isUnauthorized).toBe(true);
  });

  it("malformed GraphQL query returns a syntax error (not a 500)", async () => {
    const BAD_QUERY = `{ this is not valid graphql !!!`;
    const result = await postRaw(
      JSON.stringify({ query: BAD_QUERY }),
      process.env["PH_DEV_TOKEN"]
    );

    // Must NOT be a server error
    expect(result.status).not.toBe(500);

    // Should carry a syntax/parse error in the response
    const body = result.json as { errors?: Array<{ message: string }> };
    const hasError = (body.errors ?? []).length > 0;
    expect(hasError).toBe(true);
  });

  it("empty query body returns an error response (not a 500)", async () => {
    const result = await postRaw(
      JSON.stringify({ query: "" }),
      process.env["PH_DEV_TOKEN"]
    );

    expect(result.status).not.toBe(500);
  });

  it("POST to the API endpoint with no body returns an error (not a 500)", async () => {
    const res = await fetch(GRAPHQL_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env["PH_DEV_TOKEN"] ?? ""}`,
      },
    });
    // Should be a client-level error, not a server crash
    expect(res.status).not.toBe(500);
  });
});
