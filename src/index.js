require('dotenv').config();
const express = require('express');
const path = require('path');
const todosRouter = require('./routes/todos');

const app = express();
const PORT = process.env.PORT || 3000;

// JSON ボディのパース
app.use(express.json());

// public/ ディレクトリを静的ファイルとして配信
app.use(express.static(path.join(__dirname, '..', 'public')));

// ルートのマウント
app.use('/todos', todosRouter);

// 未定義ルートへのフォールバック
app.use((req, res) => {
  res.status(404).json({ error: 'エンドポイントが存在しません' });
});

// グローバルエラーハンドラ
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'サーバーエラーが発生しました' });
});

app.listen(PORT, () => {
  console.log(`サーバー起動: http://localhost:${PORT}`);
});
