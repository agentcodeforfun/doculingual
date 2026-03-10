import { db } from "./db";
import { eq, desc, sql } from "drizzle-orm";
import {
  users, documents, documentChunks, conversations, messages,
  type User, type InsertUser,
  type Document, type InsertDocument,
  type DocumentChunk, type InsertDocumentChunk,
  type Conversation, type InsertConversation,
  type Message, type InsertMessage,
} from "@shared/schema";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  createDocument(doc: InsertDocument): Promise<Document>;
  getDocuments(): Promise<Document[]>;
  getDocument(id: number): Promise<Document | undefined>;
  deleteDocument(id: number): Promise<void>;

  createDocumentChunk(chunk: InsertDocumentChunk): Promise<DocumentChunk>;
  createDocumentChunks(chunks: InsertDocumentChunk[]): Promise<DocumentChunk[]>;
  getDocumentChunks(documentId: number): Promise<DocumentChunk[]>;
  searchChunks(documentId: number, query: string): Promise<DocumentChunk[]>;

  createConversation(conv: InsertConversation): Promise<Conversation>;
  getConversations(documentId: number): Promise<Conversation[]>;
  getConversation(id: number): Promise<Conversation | undefined>;
  deleteConversation(id: number): Promise<void>;

  createMessage(msg: InsertMessage): Promise<Message>;
  getMessages(conversationId: number): Promise<Message[]>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async createDocument(doc: InsertDocument): Promise<Document> {
    const [document] = await db.insert(documents).values(doc).returning();
    return document;
  }

  async getDocuments(): Promise<Document[]> {
    return db.select().from(documents).orderBy(desc(documents.uploadedAt));
  }

  async getDocument(id: number): Promise<Document | undefined> {
    const [doc] = await db.select().from(documents).where(eq(documents.id, id));
    return doc;
  }

  async deleteDocument(id: number): Promise<void> {
    await db.delete(documents).where(eq(documents.id, id));
  }

  async createDocumentChunk(chunk: InsertDocumentChunk): Promise<DocumentChunk> {
    const [result] = await db.insert(documentChunks).values(chunk).returning();
    return result;
  }

  async createDocumentChunks(chunks: InsertDocumentChunk[]): Promise<DocumentChunk[]> {
    if (chunks.length === 0) return [];
    return db.insert(documentChunks).values(chunks).returning();
  }

  async getDocumentChunks(documentId: number): Promise<DocumentChunk[]> {
    return db.select().from(documentChunks)
      .where(eq(documentChunks.documentId, documentId))
      .orderBy(documentChunks.pageNumber, documentChunks.chunkIndex);
  }

  async searchChunks(documentId: number, query: string): Promise<DocumentChunk[]> {
    const keywords = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    if (keywords.length === 0) {
      return this.getDocumentChunks(documentId);
    }

    const allChunks = await this.getDocumentChunks(documentId);
    const scored = allChunks.map(chunk => {
      const content = chunk.content.toLowerCase();
      let score = 0;
      for (const keyword of keywords) {
        const matches = content.split(keyword).length - 1;
        score += matches;
      }
      return { chunk, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.filter(s => s.score > 0).slice(0, 10).map(s => s.chunk);
  }

  async createConversation(conv: InsertConversation): Promise<Conversation> {
    const [conversation] = await db.insert(conversations).values(conv).returning();
    return conversation;
  }

  async getConversations(documentId: number): Promise<Conversation[]> {
    return db.select().from(conversations)
      .where(eq(conversations.documentId, documentId))
      .orderBy(desc(conversations.createdAt));
  }

  async getConversation(id: number): Promise<Conversation | undefined> {
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, id));
    return conv;
  }

  async deleteConversation(id: number): Promise<void> {
    await db.delete(conversations).where(eq(conversations.id, id));
  }

  async createMessage(msg: InsertMessage): Promise<Message> {
    const [message] = await db.insert(messages).values(msg).returning();
    return message;
  }

  async getMessages(conversationId: number): Promise<Message[]> {
    return db.select().from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.createdAt);
  }
}

export const storage = new DatabaseStorage();
