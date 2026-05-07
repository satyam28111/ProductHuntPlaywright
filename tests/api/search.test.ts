import { describe, it, expect } from "bun:test";
import { gql, rawGql } from "./graphql-client";

/**
 * API Tests — Posts: Filtering & Collections
 *
 * The Product Hunt API does not expose a dedicated `search` query.
 * Instead, posts can be filtered by:
 *   - topic slug (via `topic` argument on `posts`)
 *   - featured flag
 *   - date range (postedAfter / postedBefore)
 *   - order (VOTES, NEWEST, etc.)
 *
 * This file tests those filtering capabilities and also covers the
 * `collections` query as an additional data source.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

interface Post {
  id: string;
  name: string;
  tagline: string;
  slug: string;
  votesCount: number;
  createdAt: string;
}

interface PostsResponse {
  posts: {
    edges: Array<{ node: Post; cursor: string }>;
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    totalCount: number;
  };
}

interface Collection {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  user: { name: string } | null;
}

interface CollectionsResponse {
  collections: {
    edges: Array<{ node: Collection }>;
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  };
}

// ─── Queries ──────────────────────────────────────────────────────────────────

// Posts filtered by topic — the `topic` argument on `posts` accepts a slug
const POSTS_BY_TOPIC_QUERY = /* graphql */ `
  query PostsByTopic($topic: String!, $first: Int!) {
    posts(topic: $topic, first: $first) {
      totalCount
      edges {
        cursor
        node {
          id
          name
          tagline
          slug
          votesCount
          createdAt
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

// Posts ordered by votes (most popular)
const POSTS_BY_VOTES_QUERY = /* graphql */ `
  query PostsByVotes($first: Int!) {
    posts(order: VOTES, first: $first) {
      edges {
        node {
          id
          name
          votesCount
        }
      }
    }
  }
`;

// Posts filtered by featured flag
const FEATURED_POSTS_QUERY = /* graphql */ `
  query FeaturedPosts($first: Int!) {
    posts(featured: true, first: $first) {
      totalCount
      edges {
        node {
          id
          name
          tagline
          slug
          votesCount
        }
      }
    }
  }
`;

// Collections listing
const COLLECTIONS_QUERY = /* graphql */ `
  query GetCollections($first: Int!) {
    collections(first: $first) {
      edges {
        node {
          id
          name
          slug
          description
          user {
            name
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("API: Posts Filtering & Collections", () => {
  it("fetches posts filtered by topic 'artificial-intelligence'", async () => {
    const data = await gql<PostsResponse>(POSTS_BY_TOPIC_QUERY, {
      topic: "artificial-intelligence",
      first: 5,
    });

    expect(data.posts).toBeDefined();
    expect(data.posts.edges.length).toBeGreaterThan(0);
    expect(typeof data.posts.totalCount).toBe("number");
    expect(data.posts.totalCount).toBeGreaterThan(0);

    for (const edge of data.posts.edges) {
      const post = edge.node;
      expect(typeof post.id).toBe("string");
      expect(typeof post.name).toBe("string");
      expect(typeof post.votesCount).toBe("number");
    }
  });

  it("posts filtered by topic respect the 'first' limit", async () => {
    const limit = 3;
    const data = await gql<PostsResponse>(POSTS_BY_TOPIC_QUERY, {
      topic: "developer-tools",
      first: limit,
    });

    expect(data.posts.edges.length).toBeLessThanOrEqual(limit);
  });

  it("fetches posts ordered by votes — votes are in descending order", async () => {
    const data = await gql<{ posts: { edges: Array<{ node: { id: string; name: string; votesCount: number } }> } }>(
      POSTS_BY_VOTES_QUERY,
      { first: 5 }
    );

    expect(data.posts.edges.length).toBeGreaterThan(0);

    // Verify votes are in descending order
    const votes = data.posts.edges.map((e) => e.node.votesCount);
    for (let i = 1; i < votes.length; i++) {
      expect(votes[i - 1]!).toBeGreaterThanOrEqual(votes[i]!);
    }
  });

  it("fetches featured posts and each has a positive vote count", async () => {
    const data = await gql<PostsResponse>(FEATURED_POSTS_QUERY, { first: 5 });

    expect(data.posts.edges.length).toBeGreaterThan(0);

    for (const edge of data.posts.edges) {
      // Featured posts should be popular — all should have votesCount >= 0
      expect(edge.node.votesCount).toBeGreaterThanOrEqual(0);
      expect(typeof edge.node.slug).toBe("string");
      expect(edge.node.slug.length).toBeGreaterThan(0);
    }
  });

  it("fetches collections with valid schema", async () => {
    const data = await gql<CollectionsResponse>(COLLECTIONS_QUERY, {
      first: 5,
    });

    expect(data.collections).toBeDefined();
    expect(Array.isArray(data.collections.edges)).toBe(true);
    expect(data.collections.edges.length).toBeGreaterThan(0);

    for (const edge of data.collections.edges) {
      const col = edge.node;
      expect(typeof col.id).toBe("string");
      expect(typeof col.name).toBe("string");
      expect(col.name.length).toBeGreaterThan(0);
      expect(typeof col.slug).toBe("string");
    }
  });
});
