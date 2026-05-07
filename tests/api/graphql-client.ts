/**
 * Shared GraphQL client for Product Hunt API tests.
 *
 * Reads PH_DEV_TOKEN from the environment (set in .env or CI secrets).
 * Usage:
 *   import { gql } from "./graphql-client";
 *   const data = await gql<MyType>(query, variables);
 */

const GRAPHQL_ENDPOINT = "https://api.producthunt.com/v2/api/graphql";

export interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string; locations?: unknown; path?: unknown }>;
}

export class GraphQLError extends Error {
  constructor(
    public readonly errors: Array<{ message: string }>,
    public readonly statusCode?: number
  ) {
    super(errors.map((e) => e.message).join("; "));
    this.name = "GraphQLError";
  }
}

/**
 * Executes a GraphQL query/mutation against the Product Hunt API.
 *
 * @param query     - GraphQL query string
 * @param variables - Optional variables map
 * @param token     - Optional override token (defaults to PH_DEV_TOKEN env var)
 * @returns         - Typed `data` from the response
 * @throws          - GraphQLError if the response contains errors or HTTP fails
 */
export async function gql<T>(
  query: string,
  variables?: Record<string, unknown>,
  token?: string
): Promise<T> {
  const authToken = token ?? process.env["PH_DEV_TOKEN"];

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  if (authToken) {
    headers["Authorization"] = `Bearer ${authToken}`;
  }

  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: "POST",
    headers,
    body: JSON.stringify({ query, variables }),
  });

  // Parse body regardless of status so we can return GraphQL-level errors
  const body: GraphQLResponse<T> = await response.json();

  if (!response.ok) {
    throw new GraphQLError(
      body.errors ?? [{ message: `HTTP ${response.status}` }],
      response.status
    );
  }

  if (body.errors && body.errors.length > 0) {
    throw new GraphQLError(body.errors, response.status);
  }

  if (body.data === undefined) {
    throw new Error("GraphQL response contained no data and no errors");
  }

  return body.data;
}

/**
 * Executes a raw request without throwing on GraphQL errors.
 * Useful for testing error-path scenarios.
 */
export async function rawGql(
  query: string,
  variables?: Record<string, unknown>,
  token?: string
): Promise<{ status: number; body: GraphQLResponse<unknown> }> {
  const authToken = token ?? process.env["PH_DEV_TOKEN"];

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  if (authToken) {
    headers["Authorization"] = `Bearer ${authToken}`;
  }

  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: "POST",
    headers,
    body: JSON.stringify({ query, variables }),
  });

  const body: GraphQLResponse<unknown> = await response.json();
  return { status: response.status, body };
}
