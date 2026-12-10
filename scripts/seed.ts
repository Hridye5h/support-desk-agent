/**
 * Seeds the database with the Brewhaus Coffee Co. demo data.
 * Run with `npm run db:seed`. Safe to re-run: it clears the tables it owns first.
 *
 * Note on the deletes: the Neon HTTP driver has no interactive transactions, so
 * this is not atomic. Instead the deletes run in foreign-key dependency order
 * (children before parents), which is what a transaction would have protected
 * us from getting wrong. The cost is that a crash mid-seed leaves a partial
 * database — acceptable for a seed script you can simply run again.
 */
import { loadEnv } from "../lib/env";
loadEnv();

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../db/schema";
import { chunkDocument } from "../lib/chunk";
import { newId } from "../lib/ids";
import { brewhausKb } from "../seed/brewhaus-kb";
import { brewhausThreads } from "../seed/brewhaus-threads";
import { evalCaseSeed } from "../seed/eval-cases";

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Put it in .env.local first.");
  }
  const db = drizzle(neon(url), { schema });

  // --- 1. clear, children first ------------------------------------------
  console.log("Clearing existing seed data ...");
  await db.delete(schema.evalResults);
  await db.delete(schema.evalRuns);
  await db.delete(schema.evalCases);
  await db.delete(schema.drafts);
  await db.delete(schema.messages);
  await db.delete(schema.threads);
  await db.delete(schema.kbChunks);
  await db.delete(schema.kbDocuments);

  // --- 2. knowledge base: documents and their chunks ---------------------
  let chunkCount = 0;
  for (const doc of brewhausKb) {
    const documentId = newId("doc");
    await db.insert(schema.kbDocuments).values({
      id: documentId,
      title: doc.title,
      source: "seed",
      content: doc.content,
    });

    const chunks = chunkDocument(doc.content);
    await db.insert(schema.kbChunks).values(
      chunks.map((content, chunkIndex) => ({
        id: newId("chk"),
        documentId,
        chunkIndex,
        content,
      })),
    );
    chunkCount += chunks.length;
  }
  console.log(
    `Inserted ${brewhausKb.length} KB documents -> ${chunkCount} chunks.`,
  );

  // --- 3. inbox: one thread + its first customer message ------------------
  // Threads are seeded unclassified (status "new", category null) because the
  // agent pipeline has not run on them. Pre-filling labels would be fake data.
  for (const thread of brewhausThreads) {
    const threadId = newId("thr");
    const arrivedAt = hoursAgo(thread.hoursAgo);

    await db.insert(schema.threads).values({
      id: threadId,
      customerName: thread.customerName,
      customerEmail: thread.customerEmail,
      subject: thread.subject,
      status: "new",
      createdAt: arrivedAt,
      updatedAt: arrivedAt,
    });

    await db.insert(schema.messages).values({
      id: newId("msg"),
      threadId,
      role: "customer",
      body: thread.body,
      createdAt: arrivedAt,
    });
  }
  console.log(`Inserted ${brewhausThreads.length} threads with messages.`);

  // --- 4. the labeled eval set -------------------------------------------
  await db.insert(schema.evalCases).values(
    evalCaseSeed.map((c) => ({
      id: newId("evc"),
      slug: c.slug,
      message: c.message,
      expectedCategory: c.expectedCategory,
      expectedUrgency: c.expectedUrgency,
      expectsNeedsHuman: c.expectsNeedsHuman,
      mustCiteKeywords: c.mustCiteKeywords,
      notes: c.notes,
    })),
  );
  console.log(`Inserted ${evalCaseSeed.length} eval cases.`);

  console.log("Seed complete.");
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
