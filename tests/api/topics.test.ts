import { describe, it, expect } from "bun:test";
import { gql } from "./graphql-client";

/**
 * API Tests — Topics
 *
 * Validates the topics endpoint: listing, schema shape, and filtering
 * posts by topic slug. Topics are PH's content categorisation system.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

interface Topic {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  followersCount: number;
  postsCount: number;
}

interface TopicsResponse {
  topics: {
    edges: Array<{
      node: Topic;
      cursor: string;
    }>;
    pageInfo: {
      hasNextPage: boolean;
      endCursor: string | null;
    };
  };
}

interface TopicPostsResponse {
  topic: {
    id: string;
    name: string;
    slug: string;
    posts: {
      edges: Array<{
        node: {
          id: string;
          name: string;
          slug: string;
        };
      }>;
    };
  };
}

// ─── Queries ──────────────────────────────────────────────────────────────────

const TOPICS_QUERY = /* graphql */ `
  query GetTopics($first: Int!) {
    topics(first: $first) {
      edges {
        cursor
        node {
          id
          name
          slug
          description
          followersCount
          postsCount
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

const TOPIC_WITH_POSTS_QUERY = /* graphql */ `
  query GetTopicWithPosts($slug: String!, $first: Int!) {
    topic(slug: $slug) {
      id
      name
      slug
      posts(first: $first) {
        edges {
          node {
            id
            name
            slug
          }
        }
      }
    }
  }
`;

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("API: Topics", () => {
  it("fetches a list of topics with correct schema", async () => {
    const data = await gql<TopicsResponse>(TOPICS_QUERY, { first: 10 });

    expect(data.topics).toBeDefined();
    expect(Array.isArray(data.topics.edges)).toBe(true);
    expect(data.topics.edges.length).toBeGreaterThan(0);

    const first = data.topics.edges[0]!.node;
    expect(typeof first.id).toBe("string");
    expect(typeof first.name).toBe("string");
    expect(first.name.length).toBeGreaterThan(0);
    expect(typeof first.slug).toBe("string");
    expect(typeof first.followersCount).toBe("number");
    expect(first.followersCount).toBeGreaterThanOrEqual(0);
    expect(typeof first.postsCount).toBe("number");
  });

  it("all returned topic slugs are non-empty strings", async () => {
    const data = await gql<TopicsResponse>(TOPICS_QUERY, { first: 10 });

    for (const edge of data.topics.edges) {
      expect(typeof edge.node.slug).toBe("string");
      expect(edge.node.slug.length).toBeGreaterThan(0);
      // Slugs should be URL-safe (lowercase, hyphens, no spaces)
      expect(edge.node.slug).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it("fetches posts for the 'artificial-intelligence' topic", async () => {
    const data = await gql<TopicPostsResponse>(TOPIC_WITH_POSTS_QUERY, {
      slug: "artificial-intelligence",
      first: 5,
    });

    expect(data.topic).toBeDefined();
    expect(data.topic.slug).toBe("artificial-intelligence");
    expect(Array.isArray(data.topic.posts.edges)).toBe(true);
    // AI is a popular topic — should have posts
    expect(data.topic.posts.edges.length).toBeGreaterThan(0);

    for (const edge of data.topic.posts.edges) {
      expect(typeof edge.node.id).toBe("string");
      expect(typeof edge.node.name).toBe("string");
    }
  });
});
