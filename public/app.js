// DOM 参照（init() 呼び出し後に有効になる）
let addForm, titleInput, prioritySelect, errorMsg, todoList, todoCount;

// DOM 要素の参照をキャッシュする
function initDom() {
  addForm    = document.getElementById('addForm');
  titleInput = document.getElementById('titleInput');
  errorMsg   = document.getElementById('errorMsg');
  todoList   = document.getElementById('todoList');
  todoCount  = document.getElementById('todoCount');
  prioritySelect = document.getElementById('prioritySelect');
}

// 全件取得して画面を再描画する
async function fetchAndRender() {
  const res = await fetch('/todos');
  if (!res.ok) throw new Error('一覧の取得に失敗しました');
  const todos = await res.json();
  render(todos);
}

// 新規作成
async function createTodo(title,priority) {
  const res = await fetch('/todos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title,priority }),
  });
  if (!res.ok) {
    const body = await res.json();
    throw new Error(body.error || '作成に失敗しました');
  }
}

// 完了状態を切り替える
async function toggleTodo(id, completed) {
  const res = await fetch(`/todos/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ completed }),
  });
  if (!res.ok) throw new Error('更新に失敗しました');
}

// 削除
async function deleteTodo(id) {
  const res = await fetch(`/todos/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('削除に失敗しました');
}

// todos 配列をもとにリストを再描画する
function render(todos) {
  todoList.innerHTML = '';

  if (todos.length === 0) {
    todoList.innerHTML = '<li class="empty">TODO がありません</li>';
    todoCount.textContent = '';
    return;
  }

  todos.forEach((todo) => {
    const li = document.createElement('li');
    li.className = `todo-item${todo.completed ? ' completed' : ''}`;
    li.dataset.id = todo.id;

    // チェックボックス（完了切り替え）
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = todo.completed;
    checkbox.setAttribute('aria-label', `完了: ${todo.title}`);
    checkbox.addEventListener('change', async () => {
      await handleError(async () => {
        await toggleTodo(todo.id, checkbox.checked);
        await fetchAndRender();
      });
    });

    // タイトル
    const span = document.createElement('span');
    span.className = 'todo-title';
    span.textContent = todo.title;
    
    // 優先度（0 は未設定のため非表示）
    const prio = document.createElement('span');
    if (todo.priority > 0) {
      prio.className = 'todo-priority';
      prio.dataset.priority = todo.priority;
      prio.textContent = todo.priority;
    }

    // 削除ボタン
    const btnDel = document.createElement('button');
    btnDel.className = 'btn-delete';
    btnDel.textContent = '✕';
    btnDel.setAttribute('aria-label', `削除: ${todo.title}`);
    btnDel.addEventListener('click', async () => {
      await handleError(async () => {
        await deleteTodo(todo.id);
        await fetchAndRender();
      });
    });

    li.append(checkbox, span, prio, btnDel);
    todoList.appendChild(li);
  });

  const done = todos.filter((t) => t.completed).length;
  todoCount.textContent = `全 ${todos.length} 件（完了 ${done} 件）`;
}

function showError(msg) { errorMsg.textContent = msg; }
function clearError()   { errorMsg.textContent = ''; }

// 非同期処理のエラーをキャッチして UI に表示する共通ラッパー
async function handleError(fn) {
  try {
    clearError();
    await fn();
  } catch (err) {
    showError(err.message);
  }
}

// イベントリスナーの登録と初期データ取得を行う
function init() {
  initDom();

  addForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = titleInput.value.trim();
    const priority = Number(prioritySelect.value);

    if (!title) {
      showError('タイトルを入力してください');
      return;
    }

    await handleError(async () => {
      await createTodo(title,priority);
      titleInput.value = '';
      clearError();
      await fetchAndRender();
    });
  });

  handleError(fetchAndRender);
}

// ブラウザ環境では DOMContentLoaded 後に自動初期化する
// （module が未定義 ＝ バンドラーなし素の HTML 読み込み）
/* c8 ignore start */
if (typeof module === 'undefined') {
  document.addEventListener('DOMContentLoaded', init);
}
/* c8 ignore stop */

// Jest（Node.js/CommonJS）環境向けエクスポート
if (typeof module !== 'undefined') {
  module.exports = { init, render, fetchAndRender, createTodo, toggleTodo, deleteTodo, showError, clearError, handleError };
}
