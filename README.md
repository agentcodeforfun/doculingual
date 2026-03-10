# DocuLingual — Bilingual PDF Q&A Engine

## Overview
A bilingual (English/Persian) Q&A engine where users upload PDF documents (including scanned PDFs), ask questions in either English or Persian, and receive AI-powered answers with references to the original document pages.

## Architecture
- **Frontend**: React + TypeScript + Tailwind CSS + shadcn/ui
- **Backend**: Express.js + TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **AI**: Google Gemini 2.5 Flash via Replit AI Integrations
- **PDF Processing**: pdf-parse v2 for text extraction

## Key Features
- PDF upload with drag-and-drop
- Text extraction from PDFs (text-based and OCR'd scanned PDFs)
- Bilingual Q&A (English and Persian/Farsi)
- Automatic language detection for questions and responses
- Page-level references in answers
- Conversation management per document
- RTL support for Persian text

## Data Model
- `documents` — uploaded PDF metadata
- `document_chunks` — extracted text chunks with page numbers
- `conversations` — Q&A sessions tied to documents
- `messages` — chat messages with role and references

## API Routes
- `POST /api/documents/upload` — upload PDF, extract text, store chunks
- `GET /api/documents` — list all documents
- `GET /api/documents/:id` — get document with chunks
- `DELETE /api/documents/:id` — delete document
- `POST /api/documents/:id/conversations` — create conversation
- `GET /api/documents/:id/conversations` — list conversations
- `GET /api/conversations/:id` — get conversation with messages
- `DELETE /api/conversations/:id` — delete conversation
- `POST /api/conversations/:id/ask` — ask a question

## Environment Variables
- `DATABASE_URL` — PostgreSQL connection string
- `AI_INTEGRATIONS_GEMINI_BASE_URL` — Gemini API base URL (auto-set)
- `AI_INTEGRATIONS_GEMINI_API_KEY` — Gemini API key (auto-set)

## File Structure
- `shared/schema.ts` — Database schema and types
- `server/db.ts` — Database connection
- `server/storage.ts` — Storage layer (CRUD operations)
- `server/routes.ts` — API routes
- `client/src/pages/home.tsx` — Main page
- `client/src/components/document-upload.tsx` — Upload component
- `client/src/components/document-list.tsx` — Document listing
- `client/src/components/qa-chat.tsx` — Q&A chat interface
