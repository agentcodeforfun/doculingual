import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import multer from "multer";
import { PDFParse } from "pdf-parse";
import { GoogleGenAI } from "@google/genai";
import fs from "fs";

const upload = multer({
  dest: "uploads/",
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed"));
    }
  },
});

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
  },
});

function chunkText(text: string, maxChunkSize = 1000): string[] {
  const sentences = text.split(/(?<=[.!?؟\n])\s+/);
  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if (current.length + sentence.length > maxChunkSize && current.length > 0) {
      chunks.push(current.trim());
      current = "";
    }
    current += sentence + " ";
  }
  if (current.trim()) {
    chunks.push(current.trim());
  }
  return chunks;
}

function detectLanguage(text: string): string {
  const persianPattern = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/g;
  const persianChars = (text.match(persianPattern) || []).length;
  const totalChars = text.replace(/\s/g, "").length;
  if (totalChars === 0) return "unknown";
  return persianChars / totalChars > 0.3 ? "persian" : "english";
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  if (!fs.existsSync("uploads")) {
    fs.mkdirSync("uploads", { recursive: true });
  }

  app.post("/api/documents/upload", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const filePath = req.file.path;
      const dataBuffer = fs.readFileSync(filePath);

      let textResult;
      let totalPages = 1;
      try {
        const parser = new PDFParse({ data: dataBuffer });
        textResult = await parser.getText();
        totalPages = textResult.total || 1;
      } catch (err) {
        fs.unlinkSync(filePath);
        return res.status(400).json({ error: "Failed to parse PDF file" });
      }

      const extractedText = textResult.text || "";
      const language = detectLanguage(extractedText);

      const originalName = req.file.originalname.replace(/\.pdf$/i, "");
      const document = await storage.createDocument({
        name: originalName,
        filename: req.file.filename,
        totalPages,
        language,
      });

      if (extractedText.trim().length > 20) {
        const chunksToInsert = [];

        for (let pageIdx = 0; pageIdx < textResult.pages.length; pageIdx++) {
          const pageText = textResult.getPageText(pageIdx + 1)?.trim();
          if (!pageText) continue;

          const textChunks = chunkText(pageText);
          for (let chunkIdx = 0; chunkIdx < textChunks.length; chunkIdx++) {
            chunksToInsert.push({
              documentId: document.id,
              pageNumber: pageIdx + 1,
              content: textChunks[chunkIdx],
              chunkIndex: chunkIdx,
            });
          }
        }

        if (chunksToInsert.length === 0) {
          const fallbackChunks = chunkText(extractedText);
          for (let chunkIdx = 0; chunkIdx < fallbackChunks.length; chunkIdx++) {
            chunksToInsert.push({
              documentId: document.id,
              pageNumber: 1,
              content: fallbackChunks[chunkIdx],
              chunkIndex: chunkIdx,
            });
          }
        }

        if (chunksToInsert.length > 0) {
          await storage.createDocumentChunks(chunksToInsert);
        }
      } else {
        const chunksToInsert = [];
        for (let page = 1; page <= totalPages; page++) {
          chunksToInsert.push({
            documentId: document.id,
            pageNumber: page,
            content: `[Scanned page ${page} - text extracted via OCR may be limited]`,
            chunkIndex: 0,
          });
        }
        if (chunksToInsert.length > 0) {
          await storage.createDocumentChunks(chunksToInsert);
        }
      }

      fs.unlinkSync(filePath);

      res.json({
        document,
        chunksCreated: extractedText.trim().length > 20,
        textLength: extractedText.length,
      });
    } catch (error: any) {
      console.error("Upload error:", error);
      res.status(500).json({ error: error.message || "Failed to upload document" });
    }
  });

  app.get("/api/documents", async (_req, res) => {
    try {
      const docs = await storage.getDocuments();
      res.json(docs);
    } catch (error) {
      console.error("Error fetching documents:", error);
      res.status(500).json({ error: "Failed to fetch documents" });
    }
  });

  app.get("/api/documents/:id", async (req, res) => {
    try {
      const doc = await storage.getDocument(parseInt(req.params.id));
      if (!doc) return res.status(404).json({ error: "Document not found" });
      const chunks = await storage.getDocumentChunks(doc.id);
      res.json({ ...doc, chunks });
    } catch (error) {
      console.error("Error fetching document:", error);
      res.status(500).json({ error: "Failed to fetch document" });
    }
  });

  app.delete("/api/documents/:id", async (req, res) => {
    try {
      await storage.deleteDocument(parseInt(req.params.id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting document:", error);
      res.status(500).json({ error: "Failed to delete document" });
    }
  });

  app.post("/api/documents/:id/conversations", async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const doc = await storage.getDocument(documentId);
      if (!doc) return res.status(404).json({ error: "Document not found" });

      const conv = await storage.createConversation({
        documentId,
        title: req.body.title || "New Conversation",
      });
      res.json(conv);
    } catch (error) {
      console.error("Error creating conversation:", error);
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  app.get("/api/documents/:id/conversations", async (req, res) => {
    try {
      const convs = await storage.getConversations(parseInt(req.params.id));
      res.json(convs);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  });

  app.get("/api/conversations/:id", async (req, res) => {
    try {
      const conv = await storage.getConversation(parseInt(req.params.id));
      if (!conv) return res.status(404).json({ error: "Conversation not found" });
      const msgs = await storage.getMessages(conv.id);
      res.json({ ...conv, messages: msgs });
    } catch (error) {
      console.error("Error fetching conversation:", error);
      res.status(500).json({ error: "Failed to fetch conversation" });
    }
  });

  app.delete("/api/conversations/:id", async (req, res) => {
    try {
      await storage.deleteConversation(parseInt(req.params.id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting conversation:", error);
      res.status(500).json({ error: "Failed to delete conversation" });
    }
  });

  app.post("/api/conversations/:id/ask", async (req, res) => {
    try {
      const conversationId = parseInt(req.params.id);
      const { question } = req.body;
      if (!question) return res.status(400).json({ error: "Question is required" });

      const conv = await storage.getConversation(conversationId);
      if (!conv) return res.status(404).json({ error: "Conversation not found" });

      const doc = await storage.getDocument(conv.documentId);
      if (!doc) return res.status(404).json({ error: "Document not found" });

      await storage.createMessage({
        conversationId,
        role: "user",
        content: question,
        references: null,
      });

      const relevantChunks = await storage.searchChunks(doc.id, question);
      const allChunks = relevantChunks.length > 0
        ? relevantChunks
        : (await storage.getDocumentChunks(doc.id)).slice(0, 15);

      const contextParts = allChunks.map(
        (c) => `[Page ${c.pageNumber}]: ${c.content}`
      );

      const historyMessages = await storage.getMessages(conversationId);
      const recentHistory = historyMessages.slice(-6);

      const systemPrompt = `You are a bilingual (English/Persian-Farsi) document Q&A assistant. You answer questions based ONLY on the provided document context. 

IMPORTANT RULES:
1. Answer in the SAME language as the question. If the question is in Persian/Farsi, answer in Persian/Farsi. If in English, answer in English.
2. Always cite page numbers when referencing information from the document.
3. If the answer cannot be found in the document context, say so clearly.
4. Format page references as [Page X] in your answer.
5. Be precise and helpful.

Document: "${doc.name}"
Total Pages: ${doc.totalPages}
Document Language: ${doc.language}

Document Context:
${contextParts.join("\n\n")}`;

      const chatHistory = recentHistory.map((m) => ({
        role: m.role === "user" ? "user" as const : "model" as const,
        parts: [{ text: m.content }],
      }));

      const contents = [
        { role: "user" as const, parts: [{ text: systemPrompt }] },
        { role: "model" as const, parts: [{ text: "I understand. I will answer questions based on the document context, responding in the same language as the question, and citing page numbers." }] },
        ...chatHistory.slice(0, -1),
        { role: "user" as const, parts: [{ text: question }] },
      ];

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-lite",
        contents,
        config: { maxOutputTokens: 4096 },
      });

      const answerText = response.text || "I could not generate an answer.";

      const pageRefs: number[] = [];
      const pageRefPattern = /\[Page\s*(\d+)\]/gi;
      let match;
      while ((match = pageRefPattern.exec(answerText)) !== null) {
        const pageNum = parseInt(match[1]);
        if (!pageRefs.includes(pageNum)) {
          pageRefs.push(pageNum);
        }
      }

      const excerpts = allChunks
        .filter((c) => pageRefs.includes(c.pageNumber))
        .slice(0, 3)
        .map((c) => c.content.substring(0, 200));

      const savedMessage = await storage.createMessage({
        conversationId,
        role: "assistant",
        content: answerText,
        references: { pageNumbers: pageRefs, excerpts },
      });

      res.json(savedMessage);
    } catch (error: any) {
      console.error("Error asking question:", error);
      res.status(500).json({ error: error.message || "Failed to process question" });
    }
  });

  return httpServer;
}
