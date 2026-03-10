import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { DocumentUpload } from "@/components/document-upload";
import { DocumentList } from "@/components/document-list";
import { QAChat } from "@/components/qa-chat";
import { FileText, MessageSquare, Languages } from "lucide-react";
import type { Document } from "@shared/schema";

export default function Home() {
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [selectedConversationId, setSelectedConversationId] = useState<number | null>(null);

  const { data: documents = [], isLoading: docsLoading } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
  });

  return (
    <div className="min-h-screen bg-background" data-testid="home-page">
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
                <Languages className="w-5 h-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-foreground tracking-tight" data-testid="app-title">
                  DocuLingual
                </h1>
                <p className="text-xs text-muted-foreground">
                  Bilingual PDF Q&A — English & فارسی
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <FileText className="w-4 h-4" />
              <span data-testid="doc-count">{documents.length} document{documents.length !== 1 ? "s" : ""}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {!selectedDocument ? (
          <div className="space-y-8">
            <section>
              <DocumentUpload onUploadSuccess={() => {
                queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
              }} />
            </section>

            <section>
              <div className="flex items-center gap-2 mb-4">
                <FileText className="w-5 h-5 text-muted-foreground" />
                <h2 className="text-lg font-semibold text-foreground">Your Documents</h2>
              </div>
              <DocumentList
                documents={documents}
                isLoading={docsLoading}
                onSelect={(doc) => {
                  setSelectedDocument(doc);
                  setSelectedConversationId(null);
                }}
                onDelete={async (id) => {
                  await apiRequest("DELETE", `/api/documents/${id}`);
                  queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
                }}
              />
            </section>
          </div>
        ) : (
          <QAChat
            document={selectedDocument}
            conversationId={selectedConversationId}
            onConversationSelect={setSelectedConversationId}
            onBack={() => {
              setSelectedDocument(null);
              setSelectedConversationId(null);
            }}
          />
        )}
      </main>
    </div>
  );
}
