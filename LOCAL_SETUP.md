# ドキュメントマスター — ローカル起動手順書

このドキュメントは、ドキュメントマスターを自分のPCでローカル起動するための手順書です。

---

## 必要な環境

| ツール    | 推奨バージョン | 確認コマンド        |
|-----------|----------------|---------------------|
| Node.js   | 20 以上        | `node --version`    |
| pnpm      | 9 以上         | `pnpm --version`    |
| Python    | 3.10 以上      | `python3 --version` |
| pip       | 最新           | `pip3 --version`    |
| Git       | 任意           | `git --version`     |

---

## セットアップ手順

### 1. リポジトリをクローン

```bash
git clone <リポジトリURL>
cd <フォルダ名>
```

### 2. Node.js 依存パッケージをインストール

```bash
pnpm install
```

### 3. Python ライブラリをインストール

```bash
pip3 install "markitdown[all]"
```

> **注意**: `markitdown[all]` には PDF・Word・PowerPoint・Excel・YouTube 対応ライブラリが含まれます。インターネット接続が必要です。

### 4. 環境変数を設定

プロジェクトルートに `.env` ファイルを作成します。

```bash
cp .env.example .env   # サンプルがある場合
# または手動で作成
```

`.env` の内容：

```
OPENAI_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxx
SESSION_SECRET=任意の長いランダム文字列
```

- `OPENAI_API_KEY`: OpenAI の API キー（[OpenAI Platform](https://platform.openai.com/api-keys) で取得）
- `SESSION_SECRET`: セッション暗号化用の任意文字列（例: `openssl rand -base64 32` で生成）

---

## 起動方法

ターミナルを **2つ** 開いて、それぞれ以下を実行します。

### ターミナル 1 — APIサーバー起動

```bash
PORT=8080 BASE_PATH=/api pnpm --filter @workspace/api-server run dev
```

起動確認：

```bash
curl http://localhost:8080/api/healthz
# {"status":"ok"} が返ればOK
```

### ターミナル 2 — フロントエンド起動

```bash
PORT=19631 BASE_PATH=/ pnpm --filter @workspace/doc-master run dev
```

起動後、ブラウザで以下を開きます：

```
http://localhost:19631
```

---

## 動作確認

1. ブラウザで `http://localhost:19631` にアクセス
2. 「ファイル」タブでPDF・Word・PowerPoint・Excel・HTMLをドラッグ＆ドロップ
3. 「URL」タブでウェブページやYouTubeのURLを入力して「変換」ボタンを押す
4. 変換されたMarkdownが表示されたら成功

---

## トラブルシューティング

### `markitdown` が見つからないエラー

```
ModuleNotFoundError: No module named 'markitdown'
```

→ Python のパスを確認してください：

```bash
python3 -m pip install "markitdown[all]"
# または
pip install "markitdown[all]"
```

---

### `OPENAI_API_KEY` 未設定エラー

APIサーバーの `.env` ファイルが正しく読み込まれているか確認してください。APIサーバーのコードは `process.env["OPENAI_API_KEY"]` を参照します。

---

### ポートが使用中エラー

```
Error: listen EADDRINUSE :::8080
```

→ 別のポートを指定してください：

```bash
PORT=3001 BASE_PATH=/api pnpm --filter @workspace/api-server run dev
```

フロントエンドからAPIを呼ぶパスは `/api` に固定されているため、プロキシが必要になる場合があります（Replit環境以外でのリバースプロキシ設定は上級者向け）。

---

### YouTube 変換が失敗する

字幕（CC）が存在しない動画は変換できません。字幕ありの動画URLをお試しください。

---

## ディレクトリ構成（参考）

```
/
├── artifacts/
│   ├── api-server/     # Express 5 バックエンド（Port 8080）
│   └── doc-master/     # React + Vite フロントエンド（Port 19631）
├── lib/
│   ├── api-spec/       # OpenAPI 仕様
│   └── api-zod/        # Zodスキーマ（自動生成）
├── docs/               # 仕様書・設計書
└── LOCAL_SETUP.md      # 本ファイル
```

---

## 使用技術

| 分類           | 技術                              |
|----------------|-----------------------------------|
| フロントエンド | React 19 + Vite + Tailwind CSS    |
| バックエンド   | Express 5 + Node.js 20+           |
| 文書変換       | Python markitdown[all]            |
| AI後処理       | OpenAI gpt-5.5                    |
| パッケージ管理 | pnpm ワークスペース               |
