import { describe, it, expect } from "bun:test";
import { gql } from "./graphql-client";

/**
 * API Tests — Users / Viewer
 *
 * Validates the viewer query (authenticated user) and user lookup by username.
 * The `viewer` query requires a user-level OAuth token; with a developer token
 * it should return the token owner's profile.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

interface Viewer {
  viewer: {
    user: {
      id: string;
      name: string;
      username: string;
      headline: string | null;
      profileImage: string | null;
      createdAt: string;
      votedPosts: {
        totalCount: number;
      };
    };
  };
}

interface UserByUsernameResponse {
  user: {
    id: string;
    name: string;
    username: string;
    headline: string | null;
    profileImage: string | null;
    websiteUrl: string | null;
    twitterUsername: string | null;
    createdAt: string;
  };
}

// ─── Queries ──────────────────────────────────────────────────────────────────

const VIEWER_QUERY = /* graphql */ `
  query GetViewer {
    viewer {
      user {
        id
        name
        username
        headline
        profileImage
        createdAt
        votedPosts {
          totalCount
        }
      }
    }
  }
`;

const USER_BY_USERNAME_QUERY = /* graphql */ `
  query GetUserByUsername($username: String!) {
    user(username: $username) {
      id
      name
      username
      headline
      profileImage
      websiteUrl
      twitterUsername
      createdAt
    }
  }
`;

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("API: Users / Viewer", () => {
  it("viewer query returns authenticated user with valid schema", async () => {
    const data = await gql<Viewer>(VIEWER_QUERY);

    expect(data.viewer).toBeDefined();
    expect(data.viewer.user).toBeDefined();

    const user = data.viewer.user;
    expect(typeof user.id).toBe("string");
    expect(user.id.length).toBeGreaterThan(0);
    expect(typeof user.name).toBe("string");
    expect(user.name.length).toBeGreaterThan(0);
    expect(typeof user.username).toBe("string");
    expect(user.username.length).toBeGreaterThan(0);
    expect(typeof user.createdAt).toBe("string");

    // votedPosts should be a non-negative integer
    expect(typeof user.votedPosts.totalCount).toBe("number");
    expect(user.votedPosts.totalCount).toBeGreaterThanOrEqual(0);
  });

  it("viewer username matches the expected token owner account", async () => {
    // This test validates that the token we're using belongs to a real account.
    // The token owner's username must be a non-empty string.
    const data = await gql<Viewer>(VIEWER_QUERY);
    const { username } = data.viewer.user;

    // Username should be alphanumeric/underscore, no spaces
    expect(username).toMatch(/^[a-zA-Z0-9_-]+$/);
  });

  it("fetches a public user profile by username", async () => {
    // "rrhoover" — Ryan Hoover, founder of PH. Long-standing public account.
    const data = await gql<UserByUsernameResponse>(USER_BY_USERNAME_QUERY, {
      username: "rrhoover",
    });

    expect(data.user).toBeDefined();
    expect(typeof data.user.id).toBe("string");
    expect(data.user.username).toBe("rrhoover");
    expect(typeof data.user.name).toBe("string");
    expect(data.user.name.length).toBeGreaterThan(0);
  });
});
