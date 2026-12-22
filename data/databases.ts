import { CORE_TOPICS } from "./db-topics/core";
import { PRACTICE_TOPICS } from "./db-topics/practice";
import type { InterviewQuestion, TopicGuide } from "./topic-guide";

export interface DBTopic {
  id: string;
  category: "Relational & ACID" | "Performance" | "Data modeling" | "Storage Engines" | "Replication & Sharding" | "Consensus & Distributed Logs" | "Beyond relational";
  title: string;
  summary: string;
  guide: TopicGuide;
  /** The details behind the guide. "Term: text" shows the term in bold; "1. ..." is a numbered step under the item before it. */
  deepDive: string[];
  tradeOffTable?: Array<{
    dimension: string;
    optionA: string;
    optionB: string;
  }>;
  mermaidDiagram?: string;
  interviewQuestions: InterviewQuestion[];
}

export interface DecisionCriterion {
  useCase: string;
  recommendedDB: "PostgreSQL" | "Redis" | "Cassandra / ScyllaDB" | "MongoDB" | "Neo4j" | "Pinecone / Milvus (Vector)" | "TimescaleDB / ClickHouse";
  rationale: string;
  avoidWhen: string;
}

export const DB_TOPICS: DBTopic[] = [...CORE_TOPICS, ...PRACTICE_TOPICS];

export const DB_DECISION_MATRIX: DecisionCriterion[] = [
  {
    useCase: "Orders, payments and most business data",
    recommendedDB: "PostgreSQL",
    rationale:
      "Transactions keep related changes together, constraints reject bad data, and SQL lets you ask questions you didn't plan for. It can also store JSON, so it is a sensible first choice when nothing else stands out.",
    avoidWhen:
      "One server can't keep up with the writes or hold the data, even after tuning, and you don't want to run sharding yourself.",
  },
  {
    useCase: "Caching, sessions, leaderboards and rate limits",
    recommendedDB: "Redis",
    rationale:
      "Data is kept in memory, so simple commands are very quick. Each command is atomic, keys can expire by themselves, and types such as counters and sorted sets fit these jobs well.",
    avoidWhen:
      "The data doesn't fit in memory at a price you accept, you need joins, or losing the last few writes in a crash would be a serious problem.",
  },
  {
    useCase: "Steady, heavy writes from many places, read by a known key",
    recommendedDB: "Cassandra / ScyllaDB",
    rationale:
      "Any server can accept a write, data is copied to several of them, and you choose how many must answer each request. You add capacity by adding servers. Chat messages and device events are typical uses.",
    avoidWhen:
      "You need joins, transactions over many rows, or new kinds of queries all the time. Each common query usually needs its own table.",
  },
  {
    useCase: "Records with nested or varying fields, such as product catalogues and content",
    recommendedDB: "MongoDB",
    rationale:
      "One document can hold everything a page needs, including lists and nested objects, so a single read is enough. Fields can differ between documents, and a change to one document is atomic.",
    avoidWhen:
      "The data is full of many-to-many relationships, or most changes must update several documents together. Transactions over many documents exist, but they cost more.",
  },
  {
    useCase: "Following connections: fraud rings, recommendations, permissions",
    recommendedDB: "Neo4j",
    rationale:
      "Relationships are stored as data in their own right, so following them for several steps is direct. Its query language, Cypher, describes paths in a readable way, where SQL would need many joins or a recursive query.",
    avoidWhen:
      "Questions go only one or two steps deep, which a relational database handles well, or the main work is totals over all records.",
  },
  {
    useCase: "Measurements over time and analytics over many rows",
    recommendedDB: "TimescaleDB / ClickHouse",
    rationale:
      "TimescaleDB is a PostgreSQL extension that splits tables by time and can compress older data. ClickHouse stores each column separately, so a query that totals a few columns skips the rest, and similar values compress well.",
    avoidWhen:
      "The work is mostly reading, changing or deleting single rows. ClickHouse in particular is not meant for ordinary business transactions.",
  },
  {
    useCase: "Search by meaning, and finding documents for a language model",
    recommendedDB: "Pinecone / Milvus (Vector)",
    rationale:
      "They index embeddings, which are lists of numbers that represent meaning, and quickly find close ones, usually approximately. They also support filters on extra fields such as language or customer.",
    avoidWhen:
      "You need exact words, codes or transactions. If you already use PostgreSQL and the collection is moderate, the pgvector extension avoids running a second system.",
  },
];
