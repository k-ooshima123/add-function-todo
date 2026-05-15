// テスト用の最小限 DOM 構造（index.html の body 内と同等） tuka
const MINIMAL_HTML = `
  <form id="addForm">
    <input type="text" id="titleInput" />
    <select id="prioritySelect">
      <option value="0">優先度なし</option>
      <option value="1">1</option>
      <option value="2">2</option>
      <option value="3">3</option>
    </select>
    <button type="submit">追加</button>
  </form>
  <p id="errorMsg"></p>
  <ul id="todoList"></ul>
  <p id="todoCount"></p>
`;

// すべての Promise が解決されるまで待つヘルパー
// setTimeout(0) はマイクロタスクキューが空になった後に実行されるため、
// 非同期処理（fetch チェーン）の完了を待つのに使う
const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

// テスト用のサンプル TODO データ
const SAMPLE_TODOS = [
  { id: 1, title: '牛乳を買う', completed: false, createdAt: '2026-04-30T00:00:00.000Z' },
  { id: 2, title: '掃除をする', completed: true,  createdAt: '2026-04-30T00:01:00.000Z' },
];

let app;

beforeEach(() => {
  // DOM をリセット
  document.body.innerHTML = MINIMAL_HTML;

  // モジュールキャッシュをリセットして新鮮な状態で読み込む
  jest.resetModules();

  // fetch をグローバルモックに差し替える
  global.fetch = jest.fn();

  app = require('../../public/app');
});

afterEach(() => {
  jest.restoreAllMocks();
});

// ─────────────────────────────────────────────
// render()
// ─────────────────────────────────────────────
describe('render()', () => {
  test('TODO リストが正しくレンダリングされる', () => {
    // Arrange
    global.fetch.mockResolvedValueOnce({ ok: true, json: async () => [] });
    app.init();

    // Act
    app.render(SAMPLE_TODOS);

    // Assert
    const items = document.querySelectorAll('.todo-item');
    expect(items).toHaveLength(2);
    expect(items[0].querySelector('.todo-title').textContent).toBe('牛乳を買う');
    expect(items[0].classList.contains('completed')).toBe(false);
    expect(items[1].querySelector('.todo-title').textContent).toBe('掃除をする');
    expect(items[1].classList.contains('completed')).toBe(true);
  });

  test('完了済み TODO はチェックボックスが checked になる', () => {
    // Arrange
    global.fetch.mockResolvedValueOnce({ ok: true, json: async () => [] });
    app.init();

    // Act
    app.render(SAMPLE_TODOS);

    // Assert
    const checkboxes = document.querySelectorAll('input[type="checkbox"]');
    expect(checkboxes[0].checked).toBe(false);
    expect(checkboxes[1].checked).toBe(true);
  });

  test('空配列を渡すと「TODO がありません」が表示される', () => {
    // Arrange
    global.fetch.mockResolvedValueOnce({ ok: true, json: async () => [] });
    app.init();

    // Act
    app.render([]);

    // Assert
    expect(document.querySelector('.empty')).not.toBeNull();
    expect(document.getElementById('todoCount').textContent).toBe('');
  });

  test('件数サマリーが正しく表示される', () => {
    // Arrange
    global.fetch.mockResolvedValueOnce({ ok: true, json: async () => [] });
    app.init();

    // Act
    app.render(SAMPLE_TODOS); // 全2件、完了1件

    // Assert
    expect(document.getElementById('todoCount').textContent).toBe('全 2 件（完了 1 件）');
  });

  test('GET /todos が失敗したとき、エラーメッセージが表示される', async () => {
    // Arrange：fetchAndRender 内の if (!res.ok) 分岐を通す
    global.fetch.mockResolvedValueOnce({ ok: false }); // init 内の GET が失敗

    // Act
    app.init();
    await flushPromises();

    // Assert
    expect(document.getElementById('errorMsg').textContent).toBe('一覧の取得に失敗しました');
  });
});

// ─────────────────────────────────────────────
// 追加フォームの送信
// ─────────────────────────────────────────────
describe('追加フォームの送信', () => {
  test('fetch POST が正しい URL・ボディで呼ばれる', async () => {
    // Arrange
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => [] })   // init 内の fetchAndRender (GET)
      .mockResolvedValueOnce({ ok: true })                          // createTodo (POST)
      .mockResolvedValueOnce({ ok: true, json: async () => [] });  // 作成後の fetchAndRender (GET)

    app.init();
    await flushPromises(); // init 内の初期 fetchAndRender 完了を待つ

    document.getElementById('titleInput').value = '新しいタスク';

    // Act
    document.getElementById('addForm').dispatchEvent(new Event('submit', { bubbles: true }));
    await flushPromises();

    // Assert
    const postCall = global.fetch.mock.calls.find(([, opts]) => opts?.method === 'POST');
    expect(postCall).toBeDefined();
    expect(postCall[0]).toBe('/todos');
    expect(JSON.parse(postCall[1].body)).toEqual({ title: '新しいタスク', priority: 0 });
  });

  test('送信成功後に入力欄がクリアされる', async () => {
    // Arrange
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => [] })
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: true, json: async () => [] });

    app.init();
    await flushPromises();

    const input = document.getElementById('titleInput');
    input.value = 'クリア確認タスク';

    // Act
    document.getElementById('addForm').dispatchEvent(new Event('submit', { bubbles: true }));
    await flushPromises();

    // Assert
    expect(input.value).toBe('');
  });

  test('title が空のとき fetch は呼ばれず、エラーメッセージが表示される', async () => {
    // Arrange
    global.fetch.mockResolvedValueOnce({ ok: true, json: async () => [] }); // init 用のみ

    app.init();
    await flushPromises();

    global.fetch.mockClear(); // init で使った分をリセット
    document.getElementById('titleInput').value = '';

    // Act
    document.getElementById('addForm').dispatchEvent(new Event('submit', { bubbles: true }));
    await flushPromises();

    // Assert
    expect(global.fetch).not.toHaveBeenCalled();
    expect(document.getElementById('errorMsg').textContent).toBeTruthy();
  });

  test('POST が失敗したとき、サーバーのエラーメッセージが表示される', async () => {
    // Arrange
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => [] })
      .mockResolvedValueOnce({ ok: false, json: async () => ({ error: 'サーバー側エラー' }) });

    app.init();
    await flushPromises();

    // 有効なタイトルで送信して POST まで到達させる
    document.getElementById('titleInput').value = '有効なタイトル';

    // Act
    document.getElementById('addForm').dispatchEvent(new Event('submit', { bubbles: true }));
    await flushPromises();

    // Assert
    expect(document.getElementById('errorMsg').textContent).toBe('サーバー側エラー');
  });

  test('POST が失敗してレスポンスに error フィールドがない場合、デフォルトメッセージが表示される', async () => {
    // Arrange：error フィールドなしのレスポンスで '作成に失敗しました' フォールバックを確認する
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => [] })
      .mockResolvedValueOnce({ ok: false, json: async () => ({}) }); // error フィールドなし

    app.init();
    await flushPromises();

    document.getElementById('titleInput').value = '有効なタイトル';

    // Act
    document.getElementById('addForm').dispatchEvent(new Event('submit', { bubbles: true }));
    await flushPromises();

    // Assert
    expect(document.getElementById('errorMsg').textContent).toBe('作成に失敗しました');
  });
});

// ─────────────────────────────────────────────
// 完了チェックボックスのクリック
// ─────────────────────────────────────────────
describe('完了チェックボックスのクリック', () => {
  test('fetch PATCH が正しい URL・ボディで呼ばれる', async () => {
    // Arrange
    global.fetch.mockResolvedValueOnce({ ok: true, json: async () => [] }); // init GET

    app.init();
    await flushPromises();

    // 未完了の TODO を描画する
    app.render([{ id: 3, title: 'チェック対象', completed: false, createdAt: '' }]);

    global.fetch
      .mockResolvedValueOnce({ ok: true })                          // toggleTodo (PATCH)
      .mockResolvedValueOnce({ ok: true, json: async () => [] });  // fetchAndRender (GET)

    const checkbox = document.querySelector('input[type="checkbox"]');

    // Act
    checkbox.click(); // checked: false → true にトグル
    await flushPromises();

    // Assert
    const patchCall = global.fetch.mock.calls.find(([, opts]) => opts?.method === 'PATCH');
    expect(patchCall).toBeDefined();
    expect(patchCall[0]).toBe('/todos/3');
    expect(JSON.parse(patchCall[1].body)).toEqual({ completed: true });
  });

  test('完了済み TODO のチェックを外すと PATCH { completed: false } が呼ばれる', async () => {
    // Arrange
    global.fetch.mockResolvedValueOnce({ ok: true, json: async () => [] });

    app.init();
    await flushPromises();

    // 完了済みの TODO を描画する
    app.render([{ id: 4, title: '完了済み', completed: true, createdAt: '' }]);

    global.fetch
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: true, json: async () => [] });

    const checkbox = document.querySelector('input[type="checkbox"]');

    // Act
    checkbox.click(); // checked: true → false にトグル
    await flushPromises();

    // Assert
    const patchCall = global.fetch.mock.calls.find(([, opts]) => opts?.method === 'PATCH');
    expect(patchCall).toBeDefined();
    expect(JSON.parse(patchCall[1].body)).toEqual({ completed: false });
  });

  test('PATCH が失敗したとき、エラーメッセージが表示される', async () => {
    // Arrange：toggleTodo 内の if (!res.ok) 分岐を通す
    global.fetch.mockResolvedValueOnce({ ok: true, json: async () => [] }); // init GET

    app.init();
    await flushPromises();

    app.render([{ id: 8, title: 'PATCH 失敗対象', completed: false, createdAt: '' }]);

    global.fetch.mockResolvedValueOnce({ ok: false }); // PATCH 失敗

    const checkbox = document.querySelector('input[type="checkbox"]');

    // Act
    checkbox.click();
    await flushPromises();

    // Assert
    expect(document.getElementById('errorMsg').textContent).toBe('更新に失敗しました');
  });
});

// ─────────────────────────────────────────────
// 削除ボタンのクリック
// ─────────────────────────────────────────────
describe('削除ボタンのクリック', () => {
  test('fetch DELETE が正しい URL で呼ばれる', async () => {
    // Arrange
    global.fetch.mockResolvedValueOnce({ ok: true, json: async () => [] }); // init GET

    app.init();
    await flushPromises();

    app.render([{ id: 5, title: '削除対象', completed: false, createdAt: '' }]);

    global.fetch
      .mockResolvedValueOnce({ ok: true })                          // deleteTodo (DELETE)
      .mockResolvedValueOnce({ ok: true, json: async () => [] });  // fetchAndRender (GET)

    const btnDel = document.querySelector('.btn-delete');

    // Act
    btnDel.click();
    await flushPromises();

    // Assert
    const deleteCall = global.fetch.mock.calls.find(([, opts]) => opts?.method === 'DELETE');
    expect(deleteCall).toBeDefined();
    expect(deleteCall[0]).toBe('/todos/5');
  });

  test('DELETE 後に fetchAndRender が呼ばれてリストが更新される', async () => {
    // Arrange
    global.fetch.mockResolvedValueOnce({ ok: true, json: async () => [] });

    app.init();
    await flushPromises();

    app.render([{ id: 6, title: '削除後確認', completed: false, createdAt: '' }]);

    // 削除後のリストは空とする
    global.fetch
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: true, json: async () => [] });

    const btnDel = document.querySelector('.btn-delete');

    // Act
    btnDel.click();
    await flushPromises();

    // Assert：空リストが描画され「TODO がありません」が表示される
    expect(document.querySelector('.empty')).not.toBeNull();
  });

  test('DELETE が失敗したとき、エラーメッセージが表示される', async () => {
    // Arrange
    global.fetch.mockResolvedValueOnce({ ok: true, json: async () => [] });

    app.init();
    await flushPromises();

    app.render([{ id: 7, title: '削除失敗対象', completed: false, createdAt: '' }]);

    global.fetch.mockResolvedValueOnce({ ok: false }); // DELETE 失敗

    const btnDel = document.querySelector('.btn-delete');

    // Act
    btnDel.click();
    await flushPromises();

    // Assert
    expect(document.getElementById('errorMsg').textContent).toBe('削除に失敗しました');
  });
});
