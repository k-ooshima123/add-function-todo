/**
 * @jest-environment node
 */
'use strict';

const request = require('supertest');
const express = require('express');

// DB をモック化（実際の PostgreSQL には接続しない）
// DBをモック化することで呼び出し時に必ず想定した値を返す挙動になるため
// テスト順による想定外エラーを防ぐことができる（例：DELETEテストの次にSELECTテストが動いた際に1件取れるはずが消えてるので0件など）
jest.mock('../../src/db/pool', () => ({ query: jest.fn() }));
const pool = require('../../src/db/pool');
const todosRouter = require('../../src/routes/todos');

// テスト用の Express アプリ（index.js の listen を避けてルーターだけをマウント）
const app = express();
app.use(express.json());
app.use('/todos', todosRouter);
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  res.status(500).json({ error: 'サーバーエラーが発生しました' });
});

// 各テスト前にモック呼び出し履歴をリセット
beforeEach(() => {
  jest.clearAllMocks();
});

// ─── テスト用フィクスチャ ──────────────────────────────────────
const TODO_1 = {
  id: 1,
  title: 'タスク1',
  completed: false,
  priority: 0,
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
};
const TODO_2 = {
  id: 2,
  title: '完了タスク',
  completed: true,
  priority: 2,
  createdAt: '2024-01-02T00:00:00.000Z',
  updatedAt: '2024-01-02T00:00:00.000Z',
};

// ─────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────
// GET /todos
// ─────────────────────────────────────────────
describe('GET /todos', () => {
  test('200 と TODO 配列を返す', async () => {
    // Arrange
    pool.query.mockResolvedValueOnce({ rows: [TODO_1, TODO_2] });

    // Act
    const res = await request(app).get('/todos');

    // Assert
    expect(res.status).toBe(200);
    expect(res.body).toEqual([TODO_1, TODO_2]);
  });
});

// ─────────────────────────────────────────────
// GET /todos?completed=true
// ─────────────────────────────────────────────
describe('GET /todos?completed=true', () => {
  test('completed=true のフィルタが効く', async () => {
    // Arrange
    pool.query.mockResolvedValueOnce({ rows: [TODO_2] });

    // Act
    const res = await request(app).get('/todos?completed=true');

    // Assert
    expect(res.status).toBe(200);
    expect(res.body).toEqual([TODO_2]);
    // パラメータ化クエリで $1 にフィルタ値が渡されていること
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('WHERE completed = $1'),
      [true]
    );
  });
});

// ─────────────────────────────────────────────
// GET /todos/:id
// ─────────────────────────────────────────────
describe('GET /todos/:id', () => {
  test('存在する ID → 200 と該当 TODO を返す', async () => {
    // Arrange
    pool.query.mockResolvedValueOnce({ rows: [TODO_1] });

    // Act
    const res = await request(app).get('/todos/1');

    // Assert
    expect(res.status).toBe(200);
    expect(res.body).toEqual(TODO_1);
  });

  test('存在しない ID → 404 を返す', async () => {
    // Arrange
    pool.query.mockResolvedValueOnce({ rows: [] });

    // Act
    const res = await request(app).get('/todos/999');

    // Assert
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });
});

// ─────────────────────────────────────────────
// POST /todos
// ─────────────────────────────────────────────
describe('POST /todos', () => {
  test('201 と作成した TODO を返す', async () => {
    // Arrange
    pool.query.mockResolvedValueOnce({ rows: [TODO_1] });

    // Act
    const res = await request(app)
      .post('/todos')
      .send({ title: 'タスク1' });

    // Assert
    expect(res.status).toBe(201);
    expect(res.body).toEqual(TODO_1);
  });

  test('title なし → 400 を返す（DB クエリ未実行）', async () => {
    // Arrange（body が空 → バリデーションで弾かれる）

    // Act
    const res = await request(app)
      .post('/todos')
      .send({});

    // Assert
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('priority 0（未設定）で 201 と作成した TODO を返す', async () => {
    // Arrange（priority 未指定 → デフォルト 0）
    pool.query.mockResolvedValueOnce({ rows: [TODO_1] });

    // Act
    const res = await request(app)
      .post('/todos')
      .send({ title: 'タスク1' });

    // Assert
    expect(res.status).toBe(201);
    expect(res.body.priority).toBe(0);
  });

  test('priority 2 を含めて 201 と作成した TODO を返す', async () => {
    // Arrange
    const todo = { ...TODO_1, priority: 2 };
    pool.query.mockResolvedValueOnce({ rows: [todo] });

    // Act
    const res = await request(app)
      .post('/todos')
      .send({ title: 'タスク1', priority: 2 });

    // Assert
    expect(res.status).toBe(201);
    expect(res.body.priority).toBe(2);
  });

  test('priority 3 を含めて 201 と作成した TODO を返す', async () => {
    // Arrange
    const todo = { ...TODO_1, priority: 3 };
    pool.query.mockResolvedValueOnce({ rows: [todo] });

    // Act
    const res = await request(app)
      .post('/todos')
      .send({ title: 'タスク1', priority: 3 });

    // Assert
    expect(res.status).toBe(201);
    expect(res.body.priority).toBe(3);
  });

  test('不正な priority → 400 を返す（DB クエリ未実行）', async () => {
    // Act
    const res = await request(app)
      .post('/todos')
      .send({ title: 'タスク1', priority: 99 });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
    expect(pool.query).not.toHaveBeenCalled();
  });
});

// ─────────────────────────────────────────────
// PATCH /todos/:id
// ─────────────────────────────────────────────
describe('PATCH /todos/:id', () => {
  test('200 と更新した TODO を返す', async () => {
    // Arrange
    const updated = { ...TODO_1, completed: true };
    pool.query.mockResolvedValueOnce({ rows: [updated] });

    // Act
    const res = await request(app)
      .patch('/todos/1')
      .send({ completed: true });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body).toEqual(updated);
  });
});

// ─────────────────────────────────────────────
// DELETE /todos/:id
// ─────────────────────────────────────────────
describe('DELETE /todos/:id', () => {
  test('204 を返す', async () => {
    // Arrange
    pool.query.mockResolvedValueOnce({ rowCount: 1 });

    // Act
    const res = await request(app).delete('/todos/1');

    // Assert
    expect(res.status).toBe(204);
  });
});
