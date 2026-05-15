const { Router } = require('express');
const pool = require('../db/pool');

const router = Router();

// SELECT 句（DB カラム → レスポンスキー名）
const COLS = 'id, title, completed, priority, created_at AS "createdAt", updated_at AS "updatedAt"';

// 全件取得（?completed=true/false による絞り込み対応）
router.get('/', async (req, res, next) => {
  try {
    const { completed } = req.query;
    if (completed !== undefined) {
      const bool = completed === 'true';
      const { rows } = await pool.query(
        `SELECT ${COLS} FROM todos WHERE completed = $1 ORDER BY created_at ASC`,
        [bool]
      );
      return res.json(rows);
    }
    const { rows } = await pool.query(
      `SELECT ${COLS} FROM todos ORDER BY created_at ASC`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// 1件取得
router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID が不正です' });
    }
    const { rows } = await pool.query(
      `SELECT ${COLS} FROM todos WHERE id = $1`,
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'TODO が見つかりません' });
    }
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// 新規作成
router.post('/', async (req, res, next) => {
  try {
    const { title, priority } = req.body;
    // 前後の空白を除去し、空文字・null は 400 を返す
    if (!title || typeof title !== 'string' || title.trim() === '') {
      return res.status(400).json({ error: 'title は必須です' });
    }
    const p = priority !== undefined ? Number(priority) : 0;
    if (![0, 1, 2, 3].includes(p)) {
      return res.status(400).json({ error: 'priority は 0〜3 の整数です' });
    }
    const { rows } = await pool.query(
      `INSERT INTO todos (title, priority) VALUES ($1, $2) RETURNING ${COLS}`,
      [title.trim(), p]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// 部分更新（completed の切り替えや title の変更）
router.patch('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID が不正です' });
    }

    const { title, priority, completed } = req.body;

    // バリデーション
    if (title !== undefined) {
      if (typeof title !== 'string' || title.trim() === '') {
        return res.status(400).json({ error: 'title が不正です' });
      }
    }
    if (completed !== undefined) {
      if (typeof completed !== 'boolean') {
        return res.status(400).json({ error: 'completed は boolean である必要があります' });
      }
    }
    if (title === undefined && completed === undefined && priority === undefined) {
      return res.status(400).json({ error: '更新するフィールドがありません' });
    }

    // 動的に SET 句を組み立てる（パラメータ化クエリ）
    const setClauses = [];
    const values = [];

    if (title !== undefined) {
      values.push(title.trim());
      setClauses.push(`title = $${values.length}`);
    }
    
    if (priority !== undefined) {
      if (![0, 1, 2, 3].includes(Number(priority))) {
        return res.status(400).json({ error: 'priority は 0〜3 の整数です' });
      }
      values.push(Number(priority));
      setClauses.push(`priority = $${values.length}`);
    }
    if (completed !== undefined) {
      values.push(completed);
      setClauses.push(`completed = $${values.length}`);
    }
    // 更新日時を現在時刻に設定
    setClauses.push('updated_at = now()');

    values.push(id);
    const { rows } = await pool.query(
      `UPDATE todos SET ${setClauses.join(', ')} WHERE id = $${values.length} RETURNING ${COLS}`,
      values
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'TODO が見つかりません' });
    }
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// 削除
router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID が不正です' });
    }

    const { rowCount } = await pool.query(
      'DELETE FROM todos WHERE id = $1',
      [id]
    );
    if (rowCount === 0) {
      return res.status(404).json({ error: 'TODO が見つかりません' });
    }
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
