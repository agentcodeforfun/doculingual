import { useState, useCallback } from "react";
import { Upload, FileText, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";

interface DocumentUploadProps {
  onUploadSuccess: () => void;
}

export function DocumentUpload({ onUploadSuccess }: DocumentUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const { toast } = useToast();

  const handleUpload = useCallback(async (file: File) => {
    if (file.type !== "application/pdf") {
      toast({
        title: "Invalid file type",
        description: "Please upload a PDF file.",
        variant: "destructive",
      });
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Maximum file size is 50MB.",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    setUploadStatus("uploading");
    setUploadProgress(20);

    const formData = new FormData();
    formData.append("file", file);

    try {
      setUploadProgress(50);
      const response = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });

      setUploadProgress(80);

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Upload failed");
      }

      const result = await response.json();
      setUploadProgress(100);
      setUploadStatus("success");

      toast({
        title: "Document uploaded successfully",
        description: `"${result.document.name}" — ${result.document.totalPages} pages processed.`,
      });

      onUploadSuccess();

      setTimeout(() => {
        setUploadStatus("idle");
        setUploadProgress(0);
        setIsUploading(false);
      }, 2000);
    } catch (error: any) {
      setUploadStatus("error");
      toast({
        title: "Upload failed",
        description: error.message || "Something went wrong.",
        variant: "destructive",
      });

      setTimeout(() => {
        setUploadStatus("idle");
        setUploadProgress(0);
        setIsUploading(false);
      }, 3000);
    }
  }, [toast, onUploadSuccess]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleUpload(file);
  }, [handleUpload]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  return (
    <Card
      className={`relative overflow-hidden transition-all duration-300 ${
        isDragging
          ? "border-primary border-2 bg-primary/5 scale-[1.01]"
          : "border-dashed border-2 border-border hover:border-muted-foreground/30"
      }`}
      data-testid="upload-area"
    >
      <CardContent className="p-0">
        <div
          className="flex flex-col items-center justify-center py-12 px-6 cursor-pointer"
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => {
            if (!isUploading) {
              const input = document.createElement("input");
              input.type = "file";
              input.accept = ".pdf";
              input.onchange = (e) => {
                const file = (e.target as HTMLInputElement).files?.[0];
                if (file) handleUpload(file);
              };
              input.click();
            }
          }}
        >
          {uploadStatus === "idle" && (
            <>
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                <Upload className="w-7 h-7 text-primary" />
              </div>
              <h3 className="text-base font-semibold text-foreground mb-1">
                Upload PDF Document
              </h3>
              <p className="text-sm text-muted-foreground text-center max-w-sm mb-4">
                Drag and drop your PDF here, or click to browse.
                Supports scanned and text-based PDFs up to 50MB.
              </p>
              <p className="text-xs text-muted-foreground/70 text-center" dir="rtl">
                فایل PDF خود را بکشید و رها کنید یا برای انتخاب کلیک کنید
              </p>
            </>
          )}

          {uploadStatus === "uploading" && (
            <>
              <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
              <p className="text-sm font-medium text-foreground mb-3">
                Processing document...
              </p>
              <div className="w-64">
                <Progress value={uploadProgress} className="h-2" />
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Extracting text and preparing chunks
              </p>
            </>
          )}

          {uploadStatus === "success" && (
            <>
              <CheckCircle2 className="w-10 h-10 text-green-500 mb-4" />
              <p className="text-sm font-medium text-foreground">
                Document uploaded successfully!
              </p>
            </>
          )}

          {uploadStatus === "error" && (
            <>
              <AlertCircle className="w-10 h-10 text-destructive mb-4" />
              <p className="text-sm font-medium text-foreground">
                Upload failed. Please try again.
              </p>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
