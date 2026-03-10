import { FileText, Trash2, ChevronRight, Clock, Globe } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { Document } from "@shared/schema";

interface DocumentListProps {
  documents: Document[];
  isLoading: boolean;
  onSelect: (doc: Document) => void;
  onDelete: (id: number) => void;
}

export function DocumentList({ documents, isLoading, onSelect, onDelete }: DocumentListProps) {
  if (isLoading) {
    return (
      <div className="grid gap-3">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="border border-card-border">
            <CardContent className="p-4">
              <div className="flex items-center gap-4">
                <Skeleton className="w-10 h-10 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <Card className="border border-dashed border-border">
        <CardContent className="py-16 flex flex-col items-center justify-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
            <FileText className="w-6 h-6 text-muted-foreground" />
          </div>
          <h3 className="text-sm font-semibold text-foreground mb-1">No documents yet</h3>
          <p className="text-sm text-muted-foreground max-w-xs">
            Upload a PDF document above to start asking questions in English or Persian.
          </p>
          <p className="text-xs text-muted-foreground/70 mt-2" dir="rtl">
            هنوز سندی آپلود نشده است. یک فایل PDF آپلود کنید.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-3" data-testid="document-list">
      {documents.map((doc) => (
        <Card
          key={doc.id}
          className="group border border-card-border hover:border-primary/30 transition-all duration-200 cursor-pointer hover-elevate"
          onClick={() => onSelect(doc)}
          data-testid={`document-card-${doc.id}`}
        >
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5 text-primary" />
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-foreground truncate" data-testid={`doc-name-${doc.id}`}>
                  {doc.name}
                </h3>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <FileText className="w-3 h-3" />
                    {doc.totalPages} page{doc.totalPages !== 1 ? "s" : ""}
                  </span>
                  <Badge variant="secondary" className="text-xs px-2 py-0 h-5">
                    <Globe className="w-3 h-3 mr-1" />
                    {doc.language === "persian" ? "فارسی" : doc.language === "english" ? "English" : "Mixed"}
                  </Badge>
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(doc.uploadedAt).toLocaleDateString()}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8 text-muted-foreground hover:text-destructive"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(doc.id);
                  }}
                  data-testid={`delete-doc-${doc.id}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
