import React, { useState } from "react";
import { FileUp, Link2, FileText, CheckCircle2, Copy, Download, AlertCircle, Loader2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useConvertUrl } from "@workspace/api-client-react";
import type { ConversionResult } from "@workspace/api-client-react/src/generated/api.schemas";

export default function Home() {
  const [result, setResult] = useState<ConversionResult | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  
  const { toast } = useToast();
  const convertUrlMutation = useConvertUrl();

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    setUploadError(null);
    setResult(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/convert/file", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "ファイルの変換に失敗しました");
      }

      const data: ConversionResult = await response.json();
      setResult(data);
      toast({
        title: "変換完了",
        description: "ドキュメントの変換に成功しました。",
      });
    } catch (err: any) {
      setUploadError(err.message || "不明なエラーが発生しました");
      toast({
        variant: "destructive",
        title: "エラー",
        description: err.message || "ファイルのアップロードに失敗しました",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleUrlSubmit = (url: string) => {
    setUploadError(null);
    setResult(null);

    if (!url.trim()) {
      setUploadError("URLを入力してください");
      return;
    }

    convertUrlMutation.mutate(
      { data: { url } },
      {
        onSuccess: (data) => {
          setResult(data);
          toast({
            title: "変換完了",
            description: "URLコンテンツの変換に成功しました。",
          });
        },
        onError: (err: any) => {
          const errMsg = err?.response?.data?.error || "URLの変換に失敗しました";
          setUploadError(errMsg);
          toast({
            variant: "destructive",
            title: "エラー",
            description: errMsg,
          });
        },
      }
    );
  };

  const isLoading = isUploading || convertUrlMutation.isPending;

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col p-4 md:p-8">
      <div className="max-w-4xl w-full mx-auto space-y-8">
        <header className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-primary font-mono flex items-center gap-2">
            <FileText className="w-8 h-8" />
            ドキュメントマスター
          </h1>
          <p className="text-muted-foreground text-sm">
            オフィス文書やウェブページをクリーンなMarkdownに変換する精密ツール。
          </p>
        </header>

        <main className="grid gap-8">
          <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-xl">
            <Tabs defaultValue="file" className="w-full">
              <CardHeader className="border-b border-border/50 pb-0 pt-4 px-6">
                <TabsList className="w-full justify-start rounded-none border-b border-transparent bg-transparent p-0">
                  <TabsTrigger 
                    value="file" 
                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 pb-3 pt-2 font-semibold"
                  >
                    ファイル
                  </TabsTrigger>
                  <TabsTrigger 
                    value="url" 
                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 pb-3 pt-2 font-semibold"
                  >
                    URL
                  </TabsTrigger>
                </TabsList>
              </CardHeader>
              <CardContent className="p-6">
                <TabsContent value="file" className="mt-0 outline-none">
                  <FileDropzone 
                    onFileSelect={handleFileUpload} 
                    disabled={isLoading} 
                  />
                  <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground justify-center">
                    <span className="bg-muted px-2 py-1 rounded-md">PDF</span>
                    <span className="bg-muted px-2 py-1 rounded-md">Word（.docx）</span>
                    <span className="bg-muted px-2 py-1 rounded-md">PowerPoint（.pptx）</span>
                    <span className="bg-muted px-2 py-1 rounded-md">Excel（.xlsx）</span>
                    <span className="bg-muted px-2 py-1 rounded-md">HTML</span>
                  </div>
                </TabsContent>
                <TabsContent value="url" className="mt-0 outline-none">
                  <UrlInput 
                    onSubmit={handleUrlSubmit} 
                    disabled={isLoading} 
                  />
                  <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground justify-center">
                    <span className="bg-muted px-2 py-1 rounded-md">YouTube URL</span>
                    <span className="bg-muted px-2 py-1 rounded-md">ウェブページ</span>
                  </div>
                </TabsContent>
              </CardContent>
            </Tabs>
          </Card>

          {uploadError && (
            <div className="p-4 rounded-md bg-destructive/10 border border-destructive/20 text-destructive flex items-center gap-3">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p className="text-sm font-medium">{uploadError}</p>
            </div>
          )}

          {isLoading && (
            <div className="p-12 rounded-lg border border-border bg-card flex flex-col items-center justify-center gap-4 text-primary animate-in fade-in zoom-in duration-300">
              <Loader2 className="w-10 h-10 animate-spin" />
              <p className="font-medium tracking-wide">変換中...</p>
            </div>
          )}

          {result && !isLoading && (
            <div className="animate-in slide-in-from-bottom-4 fade-in duration-500">
              <ConversionResultView result={result} />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function FileDropzone({ onFileSelect, disabled }: { onFileSelect: (file: File) => void, disabled: boolean }) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (e.target.files && e.target.files.length > 0) {
      onFileSelect(e.target.files[0]);
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`
        relative overflow-hidden group
        border-2 border-dashed rounded-lg p-12
        flex flex-col items-center justify-center gap-4 text-center
        transition-colors duration-200 cursor-pointer
        ${disabled ? 'opacity-50 cursor-not-allowed border-border' : ''}
        ${isDragging ? 'border-primary bg-primary/5' : 'border-border/50 hover:border-primary/50 hover:bg-muted/30'}
      `}
    >
      <input 
        type="file" 
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed" 
        onChange={handleFileInput}
        disabled={disabled}
      />
      <div className="p-4 bg-muted rounded-full group-hover:scale-110 transition-transform duration-300">
        <FileUp className={`w-8 h-8 ${isDragging ? 'text-primary' : 'text-muted-foreground'}`} />
      </div>
      <div className="space-y-1">
        <p className="text-lg font-medium text-foreground">
          ファイルをドラッグ＆ドロップ
        </p>
        <p className="text-sm text-muted-foreground">
          またはクリックしてファイルを選択
        </p>
      </div>
    </div>
  );
}

function UrlInput({ onSubmit, disabled }: { onSubmit: (url: string) => void, disabled: boolean }) {
  const [url, setUrl] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(url);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 py-8">
      <div className="space-y-2">
        <label htmlFor="url-input" className="text-sm font-medium text-foreground">
          変換するURLを入力
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input 
              id="url-input"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="pl-10 bg-background border-border/50 focus-visible:ring-primary"
              disabled={disabled}
            />
          </div>
          <Button type="submit" disabled={disabled || !url.trim()} className="min-w-[100px] font-bold">
            変換
          </Button>
        </div>
      </div>
    </form>
  );
}

function ConversionResultView({ result }: { result: ConversionResult }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result.markdown);
      setCopied(true);
      toast({
        title: "コピー完了",
        description: "クリップボードにコピーしました",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast({
        variant: "destructive",
        title: "コピー失敗",
        description: "クリップボードへのアクセスに失敗しました",
      });
    }
  };

  const handleDownload = () => {
    const blob = new Blob([result.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = result.filename || "converted.md";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="border-border overflow-hidden bg-card shadow-2xl">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 border-b border-border bg-muted/20 gap-4">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="p-2 bg-primary/10 text-primary rounded-md shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div className="truncate">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">変換結果</p>
            <p className="text-sm font-mono truncate text-foreground" title={result.originalName}>
              {result.originalName}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleCopy}
            className="flex-1 sm:flex-none border-border/50 hover:bg-muted"
          >
            {copied ? <CheckCircle2 className="w-4 h-4 mr-2 text-green-500" /> : <Copy className="w-4 h-4 mr-2" />}
            {copied ? "コピー済" : "コピー"}
          </Button>
          <Button 
            size="sm" 
            onClick={handleDownload}
            className="flex-1 sm:flex-none font-medium shadow-md shadow-primary/20"
          >
            <Download className="w-4 h-4 mr-2" />
            ダウンロード
          </Button>
        </div>
      </div>
      
      <div className="p-0 bg-[#0A0A0A] relative group">
        <div className="absolute top-0 right-0 p-2 text-xs font-mono text-muted-foreground/50 pointer-events-none select-none">
          markdown
        </div>
        <textarea
          readOnly
          value={result.markdown}
          className="w-full h-[500px] bg-transparent text-gray-300 font-mono text-sm p-6 resize-none focus:outline-none focus:ring-0 leading-relaxed"
          spellCheck={false}
        />
      </div>
    </Card>
  );
}
