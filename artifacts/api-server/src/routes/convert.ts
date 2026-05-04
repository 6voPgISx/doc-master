import { Router, type Request, type Response } from "express";
import multer from "multer";
import { spawn } from "child_process";
import { unlink, writeFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { randomUUID } from "crypto";
import { ConvertUrlBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

function runMarkitdown(input: string, isUrl: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    const args = isUrl
      ? ["-c", `python3 -c "from markitdown import MarkItDown; md = MarkItDown(); result = md.convert('${input.replace(/'/g, "\\'")}'); print(result.text_content)"`]
      : ["-c", `python3 -c "from markitdown import MarkItDown; md = MarkItDown(); result = md.convert_local('${input.replace(/'/g, "\\'")}'); print(result.text_content)"`];

    const proc = spawn("bash", args);
    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (data: Buffer) => { stdout += data.toString(); });
    proc.stderr.on("data", (data: Buffer) => { stderr += data.toString(); });
    proc.on("close", (code) => {
      if (code === 0) resolve(stdout);
      else reject(new Error(stderr || `markitdown exited with code ${code}`));
    });
    proc.on("error", (err) => reject(err));
  });
}

async function polishMarkdown(raw: string): Promise<string> {
  const response = await openai.chat.completions.create({
    model: "gpt-5.4",
    max_completion_tokens: 8192,
    messages: [
      {
        role: "system",
        content: `You are a Markdown formatting specialist. Your task is to clean up and properly structure raw text that was extracted from a document.

Rules:
- Fix heading hierarchy (# ## ### etc.) based on the document structure
- Remove duplicate or excessive blank lines (max one blank line between sections)
- Preserve all meaningful content — do NOT summarize or omit anything
- Properly format lists (- or 1. 2. 3.)
- Preserve tables in proper Markdown table format
- Wrap code blocks in triple backticks with appropriate language hints
- Remove page headers/footers, watermarks, or extraction artifacts
- Normalize inconsistent spacing and indentation
- Keep links in [text](url) format
- Output ONLY the cleaned Markdown — no explanations, no preamble`,
      },
      {
        role: "user",
        content: `Please clean up and properly format the following extracted text as valid Markdown:\n\n${raw}`,
      },
    ],
  });

  return response.choices[0]?.message?.content ?? raw;
}

function suggestFilename(originalName: string): string {
  const base = originalName
    .replace(/^https?:\/\//, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 80);
  return base ? `${base}.md` : "converted.md";
}

router.post(
  "/convert/file",
  upload.single("file"),
  async (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: "ファイルが提供されていません" });
      return;
    }

    const originalName = req.file.originalname;
    const ext = path.extname(originalName) || "";
    const tmpPath = path.join(tmpdir(), `markitdown_${randomUUID()}${ext}`);

    try {
      await writeFile(tmpPath, req.file.buffer);
      const raw = await runMarkitdown(tmpPath, false);
      const markdown = await polishMarkdown(raw.trim());
      res.json({
        markdown: markdown.trim(),
        filename: suggestFilename(originalName.replace(/\.[^.]+$/, "")),
        originalName,
      });
    } catch (err) {
      req.log.error({ err }, "File conversion failed");
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : "ファイルの変換中にエラーが発生しました",
      });
    } finally {
      await unlink(tmpPath).catch(() => {});
    }
  },
);

router.post("/convert/url", async (req: Request, res: Response) => {
  const parsed = ConvertUrlBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "無効なURLです" });
    return;
  }

  const { url } = parsed.data;

  try {
    const raw = await runMarkitdown(url, true);
    const markdown = await polishMarkdown(raw.trim());
    res.json({
      markdown: markdown.trim(),
      filename: suggestFilename(url),
      originalName: url,
    });
  } catch (err) {
    req.log.error({ err }, "URL conversion failed");
    res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : "URLの変換中にエラーが発生しました",
    });
  }
});

export default router;
