import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  ArrowLeft, Send, FileText, Plus, Trash2, MessageSquare,
  Loader2, BookOpen, ChevronDown, ChevronUp, Sparkles
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import type { Document, Conversation, Message } from "@shared/schema";

interface QAChatProps {
  document: Document;
  conversationId: number | null;
  onConversationSelect: (id: number | null) => void;
  onBack: () => void;
}

export function QAChat({ document, conversationId, onConversationSelect, onBack }: QAChatProps) {
  const [question, setQuestion] = useState("");
  const [showConversations, setShowConversations] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { toast } = useToast();

  const { data: conversations = [] } = useQuery<Conversation[]>({
    queryKey: ["/api/documents", document.id, "conversations"],
  });

  const { data: conversationData, isLoading: messagesLoading } = useQuery<Conversation & { messages: Message[] }>({
    queryKey: ["/api/conversations", conversationId],
    enabled: !!conversationId,
  });

  const messages = conversationData?.messages || [];

  const createConversation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/documents/${document.id}/conversations`, {
        title: "New Chat",
      });
      return res.json();
    },
    onSuccess: (conv: Conversation) => {
      onConversationSelect(conv.id);
      queryClient.invalidateQueries({ queryKey: ["/api/documents", document.id, "conversations"] });
    },
  });

  const deleteConversation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/conversations/${id}`);
    },
    onSuccess: () => {
      onConversationSelect(null);
      queryClient.invalidateQueries({ queryKey: ["/api/documents", document.id, "conversations"] });
    },
  });

  const askQuestion = useMutation({
    mutationFn: async (q: string) => {
      let activeConvId = conversationId;

      if (!activeConvId) {
        const res = await apiRequest("POST", `/api/documents/${document.id}/conversations`, {
          title: q.substring(0, 60) + (q.length > 60 ? "..." : ""),
        });
        const conv = await res.json();
        activeConvId = conv.id;
        onConversationSelect(conv.id);
        queryClient.invalidateQueries({ queryKey: ["/api/documents", document.id, "conversations"] });
      }

      const res = await apiRequest("POST", `/api/conversations/${activeConvId}/ask`, {
        question: q,
      });
      const result = await res.json();
      return { result, activeConvId };
    },
    onSuccess: ({ activeConvId }) => {
      setQuestion("");
      queryClient.invalidateQueries({ queryKey: ["/api/conversations", activeConvId] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to get answer",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, askQuestion.isPending]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || askQuestion.isPending) return;
    askQuestion.mutate(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const isPersian = (text: string) => /[\u0600-\u06FF]/.test(text);

  return (
    <div className="flex flex-col h-[calc(100vh-7rem)]" data-testid="qa-chat">
      <div className="flex items-center gap-3 mb-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={onBack}
          className="h-9 w-9"
          data-testid="back-button"
        >
          <ArrowLeft className="w-4 h-4" />
        </Button>

        <div className="flex-1 min-w-0">
          <h2 className="text-base font-semibold text-foreground truncate" data-testid="doc-title">
            {document.name}
          </h2>
          <div className="flex items-center gap-2 mt-0.5">
            <Badge variant="secondary" className="text-xs px-2 py-0 h-5">
              {document.totalPages} pages
            </Badge>
            <Badge variant="secondary" className="text-xs px-2 py-0 h-5">
              {document.language === "persian" ? "فارسی" : "English"}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowConversations(!showConversations)}
            className="text-xs"
            data-testid="toggle-conversations"
          >
            <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
            Chats ({conversations.length})
            {showConversations ? (
              <ChevronUp className="w-3.5 h-3.5 ml-1" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 ml-1" />
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              onConversationSelect(null);
              createConversation.mutate();
            }}
            className="text-xs"
            data-testid="new-chat-button"
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" />
            New
          </Button>
        </div>
      </div>

      {showConversations && (
        <Card className="mb-4 border border-card-border">
          <CardContent className="p-3">
            <ScrollArea className="max-h-40">
              {conversations.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">
                  No conversations yet. Ask a question to start.
                </p>
              ) : (
                <div className="space-y-1">
                  {conversations.map((conv) => (
                    <div
                      key={conv.id}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                        conv.id === conversationId
                          ? "bg-primary/10 text-primary"
                          : "hover:bg-muted"
                      }`}
                      onClick={() => {
                        onConversationSelect(conv.id);
                        setShowConversations(false);
                      }}
                      data-testid={`conversation-item-${conv.id}`}
                    >
                      <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                      <span className="text-xs truncate flex-1">{conv.title}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 opacity-50 hover:opacity-100 hover:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteConversation.mutate(conv.id);
                        }}
                        data-testid={`delete-conv-${conv.id}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      <Card className="flex-1 flex flex-col border border-card-border overflow-hidden">
        <ScrollArea className="flex-1 p-4">
          {!conversationId && messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full py-16">
              <div className="w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center mb-6">
                <Sparkles className="w-8 h-8 text-primary" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">
                Ask a question about this document
              </h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-3">
                I can answer questions in both English and Persian. I'll cite page numbers and provide references from the document.
              </p>
              <p className="text-sm text-muted-foreground/70 text-center max-w-md" dir="rtl">
                می‌توانید سؤالات خود را به فارسی یا انگلیسی بپرسید. پاسخ‌ها با ارجاع به صفحات سند ارائه می‌شوند.
              </p>
              <div className="flex flex-wrap gap-2 mt-6 justify-center">
                {[
                  "What is this document about?",
                  "خلاصه‌ای از این سند بدهید",
                  "List the main topics",
                  "نکات کلیدی را بگویید",
                ].map((q) => (
                  <Button
                    key={q}
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => {
                      setQuestion(q);
                      textareaRef.current?.focus();
                    }}
                    data-testid={`suggestion-${q.substring(0, 10)}`}
                    dir={isPersian(q) ? "rtl" : "ltr"}
                  >
                    {q}
                  </Button>
                ))}
              </div>
            </div>
          ) : messagesLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className={`flex ${i % 2 === 0 ? "justify-end" : "justify-start"}`}>
                  <Skeleton className="h-16 w-3/4 rounded-2xl" />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))}
              {askQuestion.isPending && (
                <div className="flex justify-start">
                  <div className="bg-card border border-card-border rounded-2xl rounded-tl-md px-4 py-3 max-w-[85%]">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Thinking...</span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </ScrollArea>

        <div className="border-t border-border p-4">
          <form onSubmit={handleSubmit} className="flex gap-2 items-end">
            <Textarea
              ref={textareaRef}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question in English or Persian... / سؤال خود را بپرسید..."
              className="min-h-[44px] max-h-32 resize-none text-sm"
              dir={isPersian(question) ? "rtl" : "ltr"}
              disabled={askQuestion.isPending}
              data-testid="question-input"
            />
            <Button
              type="submit"
              size="icon"
              className="h-11 w-11 shrink-0"
              disabled={!question.trim() || askQuestion.isPending}
              data-testid="send-button"
            >
              {askQuestion.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const [showRefs, setShowRefs] = useState(false);
  const isUser = message.role === "user";
  const isPersianText = /[\u0600-\u06FF]/.test(message.content);
  const refs = message.references as { pageNumbers: number[]; excerpts: string[] } | null;

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`} data-testid={`message-${message.id}`}>
      <div
        className={`max-w-[85%] ${
          isUser
            ? "bg-primary text-primary-foreground rounded-2xl rounded-tr-md px-4 py-3"
            : "bg-card border border-card-border rounded-2xl rounded-tl-md px-4 py-3"
        }`}
        dir={isPersianText ? "rtl" : "ltr"}
      >
        <div className="text-sm whitespace-pre-wrap leading-relaxed">
          {message.content}
        </div>

        {!isUser && refs && refs.pageNumbers && refs.pageNumbers.length > 0 && (
          <div className="mt-3 pt-3 border-t border-border/50">
            <button
              onClick={() => setShowRefs(!showRefs)}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
              data-testid={`toggle-refs-${message.id}`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>References: Pages {refs.pageNumbers.join(", ")}</span>
              {showRefs ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>

            {showRefs && refs.excerpts && refs.excerpts.length > 0 && (
              <div className="mt-2 space-y-2">
                {refs.excerpts.map((excerpt, i) => (
                  <div
                    key={i}
                    className="text-xs text-muted-foreground bg-muted/50 rounded-lg px-3 py-2 border-l-2 border-primary/30"
                    dir={/[\u0600-\u06FF]/.test(excerpt) ? "rtl" : "ltr"}
                  >
                    {excerpt}...
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
