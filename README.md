# TODO アプリ

Node.js + Express で構築したシンプルな TODO アプリです。  
バックエンドはインメモリでデータを管理し、フロントエンドは静的 HTML + fetch API で動作します。

---

## 起動方法

### 1. 依存パッケージのインストール

```bash
npm install
```

### 2. サーバー起動

```bash
npm start
```

ブラウザで `http://localhost:3000` を開くと UI が表示されます。

### 開発時（ファイル変更を自動検知）

```bash
npm run dev
```

> Node.js 18 以上が必要です（`--watch` オプションを使用）。

### ポートの変更

環境変数 `PORT` で変更できます。

```bash
PORT=8080 npm start
```

---

## API エンドポイント一覧

ベース URL: `http://localhost:3000`

| メソッド | パス | 説明 | リクエストボディ |
|---|---|---|---|
| `GET` | `/todos` | TODO を全件取得 | なし |
| `POST` | `/todos` | TODO を新規作成 | `{ "title": "string" }` |
| `PATCH` | `/todos/:id` | TODO を部分更新 | `{ "title"?: "string", "completed"?: boolean }` |
| `DELETE` | `/todos/:id` | TODO を削除 | なし |

### レスポンス例

**GET /todos**

```json
[
  { "id": 1, "title": "牛乳を買う", "completed": false, "createdAt": "2026-04-30T10:00:00.000Z" },
  { "id": 2, "title": "掃除をする", "completed": true,  "createdAt": "2026-04-30T10:05:00.000Z" }
]
```

**POST /todos**

```json
// リクエスト
{ "title": "牛乳を買う" }

// レスポンス 201 Created
{ "id": 1, "title": "牛乳を買う", "completed": false, "createdAt": "2026-04-30T10:00:00.000Z" }
```

**PATCH /todos/1**

```json
// リクエスト
{ "completed": true }

// レスポンス 200 OK
{ "id": 1, "title": "牛乳を買う", "completed": true, "createdAt": "2026-04-30T10:00:00.000Z" }
```

**DELETE /todos/1**

```
レスポンス 204 No Content
```

---

## ディレクトリ構成

```
.
├── public/
│   └── index.html       # フロントエンド（一覧・追加・完了・削除）
├── src/
│   ├── index.js         # Express サーバーのエントリポイント
│   └── routes/
│       └── todos.js     # /todos ルート定義（インメモリ）
└── package.json
```

---

## 注意事項

- データはサーバーのメモリ上に保存されるため、**サーバーを再起動するとリセット**されます。
- 永続化が必要な場合は SQLite や PostgreSQL などのデータベースへの置き換えを検討してください。
