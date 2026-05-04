import { Router, type Request, type Response } from "express";
import multer from "multer";
import { spawn } from "child_process";
import { unlink, writeFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { randomUUID } from "crypto";
import { ConvertUrlBody } from "@workspace/api-zod";
import OpenAI from "openai";

const router = Router();

const openai = new OpenAI({
  apiKey: process.env["OPENAI_API_KEY"],
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
});

function runMarkitdown(input: string, isUrl: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    const args = isUrl
      ? [
          "-c",
          `python3 -c "from markitdown import MarkItDown; md = MarkItDown(); result = md.convert('${input.replace(/'/g, "\\'")}'); print(result.text_content)"`,
        ]
      : [
          "-c",
          `python3 -c "from markitdown import MarkItDown; md = MarkItDown(); result = md.convert_local('${input.replace(/'/g, "\\'")}'); print(result.text_content)"`,
        ];

    const proc = spawn("bash", args);

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (data: Buffer) => {
      stdout += data.toString();
    });

    proc.stderr.on("data", (data: Buffer) => {
      stderr += data.toString();
    });

    proc.on("close", (code) => {
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(new Error(stderr || `markitdown exited with code ${code}`));
      }
    });

    proc.on("error", (err) => {
      reject(err);
    });
  });
}

async function polishMarkdown(raw: string): Promise<string> {
  const response = await openai.chat.completions.create({
    model: "gpt-4.5-preview",
    max_completion_tokens: 8192,
    messages: [
      {
        role: "system",
        content: `You are a Markdown formatting specialist. Your job is to take raw text that was extracted from a document and reformat it into clean, well-structured Markdown.

Rules:
- Preserve ALL original content — do not add, remove, or summarize any information
- Remove excessive blank lines (max 1 blank line between sections)
- Fix heading hierarchy: use # for top-level title, ## for sections, ### for subsections
- Format lists properly (- for unordered, 1. for ordered)
- Format tables using proper Markdown table syntax if tabular data exists
- Format code blocks with appropriate language hints if code is present
- Bold important terms or labels where appropriate
- Remove artifact characters, page numbers, headers/footers that are repeated noise
- Output ONLY the formatted Markdown — no preamble, no explanation`,
      },
      {
        role: "user",
        content: raw,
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
      const rawMarkdown = await runMarkitdown(tmpPath, false);
      const markdown = await polishMarkdown(rawMarkdown.trim());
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
    const rawMarkdown = await runMarkitdown(url, true);
    const markdown = await polishMarkdown(rawMarkdown.trim());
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
