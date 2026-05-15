# アーキテクチャドキュメント

## 1. システム概要

シンプルな TODO 管理 Web アプリ。ブラウザから TODO の作成・完了切り替え・削除ができる。
バックエンドは Express REST API、データは PostgreSQL に永続化する。フロントエンドはバンドラーを使わない素の HTML/CSS/JS で構成され、fetch API でバックエンドと通信する。

---

## 2. 技術スタック

| 分類 | 技術 | バージョン | 採用理由 |
|------|------|-----------|---------|
| ランタイム | Node.js | 系 LTS | サーバー・クライアント両方を JS で統一できる |
| Web フレームワーク | Express | ^4.18 | 軽量で学習コストが低く、ミドルウェア構成が柔軟 |
| DB ドライバ | pg (node-postgres) | ^8.20 | PostgreSQL 向けの標準的な Node.js ドライバ |
| 設定管理 | dotenv | ^17.4 | 環境変数を `.env` ファイルから読み込む |
| テスト | Jest | ^29.7 | Node.js 向けの定番テストフレームワーク |
| E2E HTTP テスト | supertest | ^7.2 | Express アプリに HTTP リクエストを送るテストユーティリティ |
| フロントエンドテスト環境 | jest-environment-jsdom | ^29.7 | Node.js 上でブラウザ DOM をシミュレートする |
| フロントエンド | 素の HTML / CSS / JS | — | 依存ゼロで動作確認・学習が容易 |
| データベース | PostgreSQL | — | ACID 準拠の永続化ストレージ |

---

## 3. ディレクトリ構成

```
.
├── public/
│   ├── index.html   # HTML シェル（レイアウト・スタイル定義）
│   └── app.js       # フロントエンドロジック（fetch・DOM操作）
├── src/
│   ├── index.js          # エントリポイント（Express 初期化・ミドルウェア・ポート起動）
│   ├── routes/
│   │   └── todos.js      # /todos ルート定義（CRUD 全操作）
│   └── db/
│       └── pool.js       # PostgreSQL 接続プール（環境変数から設定読み込み）
├── __tests__/
│   ├── routes/
│   │   └── todos.test.js    # バックエンド API の統合テスト（supertest）
│   └── frontend/
│       └── todo.test.js     # フロントエンドロジックの単体テスト（jsdom）
├── docs/
│   └── architecture.md  # 本ドキュメント
├── .env                 # 環境変数（Git 管理外）
├── package.json
└── CLAUDE.md            # Claude Code 向けプロジェクト規約
```

### 各ファイルの役割

| ファイル | 役割 |
|---------|------|
| `public/index.html` | HTML 構造とインラインスタイル。`app.js` を読み込む |
| `public/app.js` | TODO の取得・作成・更新・削除を行う fetch 関数と DOM 描画ロジック |
| `src/index.js` | dotenv 読み込み → Express 初期化 → ミドルウェア設定 → ルートマウント → サーバー起動 |
| `src/routes/todos.js` | GET / POST / PATCH / DELETE の各ハンドラ。バリデーションと DB クエリを担当 |
| `src/db/pool.js` | `pg.Pool` インスタンスを生成してエクスポート。接続設定は環境変数から取得 |

---

## 4. データフロー図

```
┌─────────────────────────────────────────────────────┐
│                    ブラウザ                          │
│                                                     │
│  index.html ──読み込み──> app.js                    │
│                              │                      │
│                    fetch('/todos', ...)              │
└──────────────────────┬──────────────────────────────┘
                       │ HTTP リクエスト（JSON）
                       ▼
┌─────────────────────────────────────────────────────┐
│                  Express サーバー                    │
│                                                     │
│  src/index.js                                       │
│    ├─ express.json()   ← リクエストボディをパース    │
│    ├─ express.static() ← public/ を配信             │
│    └─ /todos           ← todos ルーターへ委譲        │
│                                                     │
│  src/routes/todos.js                                │
│    ├─ バリデーション                                 │
│    └─ pool.query(SQL, params)                       │
└──────────────────────┬──────────────────────────────┘
                       │ パラメータ化クエリ
                       ▼
┌─────────────────────────────────────────────────────┐
│                  PostgreSQL                          │
│                                                     │
│  todos テーブル                                     │
│    SELECT / INSERT / UPDATE / DELETE                │
└─────────────────────────────────────────────────────┘
                       │ rows / rowCount
                       ▼
              Express がレスポンス生成
                       │ HTTP レスポンス（JSON）
                       ▼
                  ブラウザで描画
```

---

## 5. API エンドポイント一覧

### 共通仕様

- ベース URL: `http://localhost:3000`
- リクエスト／レスポンスの Content-Type: `application/json`
- TODO オブジェクトの形式（レスポンス共通）:

```json
{
  "id": 1,
  "title": "買い物をする",
  "completed": false,
  "createdAt": "2026-05-15T10:00:00.000Z",
  "updatedAt": "2026-05-15T10:00:00.000Z"
}
```

---

### GET `/todos`

全件取得。クエリパラメータで絞り込み可能。

| 項目 | 内容 |
|------|------|
| クエリパラメータ | `completed=true` / `completed=false`（省略時は全件） |
| 成功レスポンス | `200 OK` — TODO オブジェクトの配列 |

```json
[
  { "id": 1, "title": "買い物をする", "completed": false, ... },
  { "id": 2, "title": "掃除をする",   "completed": true,  ... }
]
```

---

### GET `/todos/:id`

1件取得。

| 項目 | 内容 |
|------|------|
| パスパラメータ | `id` — 正の整数 |
| 成功レスポンス | `200 OK` — TODO オブジェクト |
| エラー | `400` ID が不正 / `404` 該当なし |

---

### POST `/todos`

新規作成。

| 項目 | 内容 |
|------|------|
| リクエストボディ | `{ "title": "文字列（必須・空白不可）" }` |
| 成功レスポンス | `201 Created` — 作成した TODO オブジェクト |
| エラー | `400` title が空・未指定 |

```json
// リクエスト
{ "title": "買い物をする" }

// レスポンス 201
{ "id": 1, "title": "買い物をする", "completed": false, "createdAt": "...", "updatedAt": "..." }
```

---

### PATCH `/todos/:id`

部分更新（`title` と `completed` のいずれか、または両方）。

| 項目 | 内容 |
|------|------|
| パスパラメータ | `id` — 正の整数 |
| リクエストボディ | `{ "title"?: string, "completed"?: boolean }` — 少なくとも1フィールド必須 |
| 成功レスポンス | `200 OK` — 更新後の TODO オブジェクト |
| エラー | `400` ID が不正 / `400` バリデーション違反 / `404` 該当なし |

```json
// リクエスト（完了状態の切り替え）
{ "completed": true }

// レスポンス 200
{ "id": 1, "title": "買い物をする", "completed": true, "createdAt": "...", "updatedAt": "..." }
```

---

### DELETE `/todos/:id`

削除。

| 項目 | 内容 |
|------|------|
| パスパラメータ | `id` — 正の整数 |
| 成功レスポンス | `204 No Content` — ボディなし |
| エラー | `400` ID が不正 / `404` 該当なし |

---

## 6. データベーススキーマ

### `todos` テーブル

```sql
CREATE TABLE todos (
  id         SERIAL      PRIMARY KEY,
  title      TEXT        NOT NULL,
  completed  BOOLEAN     NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

| カラム | 型 | 制約 | 意味 |
|-------|----|------|------|
| `id` | SERIAL | PRIMARY KEY | 自動採番の一意識別子 |
| `title` | TEXT | NOT NULL | TODO のタイトル（前後の空白はアプリ側でトリムして保存） |
| `completed` | BOOLEAN | NOT NULL DEFAULT false | 完了フラグ。未完了: `false`、完了: `true` |
| `created_at` | TIMESTAMPTZ | NOT NULL DEFAULT now() | レコード作成日時（タイムゾーン付き） |
| `updated_at` | TIMESTAMPTZ | NOT NULL DEFAULT now() | 最終更新日時。PATCH 時にアプリ側で `now()` へ更新 |

> **注:** `updated_at` の自動更新はトリガーではなく、`PATCH` ハンドラの UPDATE 文で `updated_at = now()` を明示的にセットしている。

---

## 7. 環境変数一覧

`.env` ファイルで設定する（`.env` は Git 管理外）。

| 変数名 | 必須 | デフォルト | 説明 |
|--------|------|----------|------|
| `DB_HOST` | ○ | — | PostgreSQL サーバーのホスト名または IP アドレス |
| `DB_PORT` | — | `5432` | PostgreSQL の待受ポート番号 |
| `DB_NAME` | ○ | — | 接続するデータベース名 |
| `DB_USER` | ○ | — | 接続ユーザー名 |
| `DB_PASSWORD` | ○ | — | 接続パスワード |
| `PORT` | — | `3000` | Express サーバーの待受ポート番号 |

`.env` の記述例:

```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=todo_db
DB_USER=todo_user
DB_PASSWORD=todo_password
PORT=3000
```

---

## 8. ローカル開発の起動手順

### 前提条件

- Node.js 18 以上
- PostgreSQL 14 以上

### 手順

```bash
# 1. リポジトリをクローン
git clone <repository-url>
cd <project-dir>

# 2. 依存パッケージをインストール
npm install

# 3. 環境変数を設定
cp .env.example .env   # .env.example がない場合は手動で作成
# .env を編集して DB_HOST / DB_NAME / DB_USER / DB_PASSWORD を設定

# 4. データベースとテーブルを作成
psql -U <superuser> -c "CREATE USER todo_user WITH PASSWORD 'todo_password';"
psql -U <superuser> -c "CREATE DATABASE todo_db OWNER todo_user;"
psql -U todo_user -d todo_db -c "
  CREATE TABLE todos (
    id         SERIAL      PRIMARY KEY,
    title      TEXT        NOT NULL,
    completed  BOOLEAN     NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
"

# 5. 開発サーバー起動（ファイル変更を検知して自動再起動）
npm run dev

# 6. ブラウザで確認
open http://localhost:3000
```

### テスト実行

```bash
# 全テスト実行
npm test

# カバレッジレポートを出力
npm run test:coverage
```
