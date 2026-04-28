import React, { useCallback, useEffect, useMemo, useState } from 'react';
import './App.css';

const API_PATH = '/todos';

const emptyForm = {
  title: '',
  deadline: '',
  priority: 'medium',
  status: 'todo',
};

const priorityLabels = {
  high: '高',
  medium: '中',
  low: '低',
};

const statusLabels = {
  todo: '未完了',
  done: '完了',
};

const getTodoId = (todo) => todo._id || todo.id;

const toDateInputValue = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

const formatDate = (value) => {
  if (!value) return '未設定';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '未設定';
  return new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
};

const formatDateTime = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

const buildTodoPayload = (form) => ({
  title: form.title.trim(),
  deadline: form.deadline || null,
  priority: form.priority,
  status: form.status,
});

function App() {
  const [todos, setTodos] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    status: 'all',
    sort: 'createdAt',
    order: 'desc',
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const requestUrl = useMemo(() => {
    const params = new URLSearchParams();

    if (filters.search.trim()) params.set('search', filters.search.trim());
    if (filters.status !== 'all') params.set('status', filters.status);
    params.set('sort', filters.sort);
    params.set('order', filters.order);

    const query = params.toString();
    return query ? `${API_PATH}?${query}` : API_PATH;
  }, [filters]);

  const activeTodo = useMemo(
    () => todos.find((todo) => getTodoId(todo) === editingId),
    [editingId, todos]
  );

  const summary = useMemo(
    () => ({
      total: todos.length,
      todo: todos.filter((todo) => todo.status === 'todo').length,
      done: todos.filter((todo) => todo.status === 'done').length,
    }),
    [todos]
  );

  const fetchTodos = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(requestUrl);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'ToDoの取得に失敗しました');
      }

      setTodos(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'ToDoの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, [requestUrl]);

  useEffect(() => {
    fetchTodos();
  }, [fetchTodos]);

  const updateForm = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const updateFilters = (field, value) => {
    setFilters((current) => ({ ...current, [field]: value }));
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const payload = buildTodoPayload(form);
    if (!payload.title) {
      setError('タイトルを入力してください');
      return;
    }

    const url = editingId ? `${API_PATH}/${editingId}` : API_PATH;
    const method = editingId ? 'PUT' : 'POST';

    setSaving(true);
    setError('');

    try {
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'ToDoの保存に失敗しました');
      }

      resetForm();
      await fetchTodos();
    } catch (err) {
      setError(err.message || 'ToDoの保存に失敗しました');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (todo) => {
    setEditingId(getTodoId(todo));
    setForm({
      title: todo.title || '',
      deadline: toDateInputValue(todo.deadline),
      priority: todo.priority || 'medium',
      status: todo.status || 'todo',
    });
    setError('');
  };

  const toggleStatus = async (todo) => {
    const id = getTodoId(todo);
    const nextStatus = todo.status === 'done' ? 'todo' : 'done';

    setError('');

    try {
      const response = await fetch(`${API_PATH}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'ステータス更新に失敗しました');
      }

      await fetchTodos();
    } catch (err) {
      setError(err.message || 'ステータス更新に失敗しました');
    }
  };

  const deleteTodo = async (todo) => {
    const id = getTodoId(todo);
    const ok = window.confirm(`「${todo.title}」を削除しますか？`);
    if (!ok) return;

    setError('');

    try {
      const response = await fetch(`${API_PATH}/${id}`, { method: 'DELETE' });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'ToDoの削除に失敗しました');
      }

      if (editingId === id) resetForm();
      await fetchTodos();
    } catch (err) {
      setError(err.message || 'ToDoの削除に失敗しました');
    }
  };

  return (
    <main className="app-shell">
      <section className="app-header" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">Todo v3</p>
          <h1 id="page-title">ToDo管理</h1>
        </div>
        <div className="summary" aria-label="ToDo件数">
          <span>全 {summary.total}</span>
          <span>未完了 {summary.todo}</span>
          <span>完了 {summary.done}</span>
        </div>
      </section>

      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}

      <section className="workspace">
        <form className="todo-form" onSubmit={handleSubmit} aria-label="ToDoフォーム">
          <div className="form-heading">
            <h2>{editingId ? 'ToDoを編集' : 'ToDoを追加'}</h2>
            {editingId && activeTodo && <span>{activeTodo.title}</span>}
          </div>

          <label>
            タイトル
            <input
              value={form.title}
              onChange={(event) => updateForm('title', event.target.value)}
              placeholder="例: 買い物リストを作る"
              maxLength="200"
            />
          </label>

          <div className="field-grid">
            <label>
              締切日
              <input
                type="date"
                value={form.deadline}
                onChange={(event) => updateForm('deadline', event.target.value)}
              />
            </label>
            <label>
              優先度
              <select
                value={form.priority}
                onChange={(event) => updateForm('priority', event.target.value)}
              >
                <option value="high">高</option>
                <option value="medium">中</option>
                <option value="low">低</option>
              </select>
            </label>
            <label>
              ステータス
              <select
                value={form.status}
                onChange={(event) => updateForm('status', event.target.value)}
              >
                <option value="todo">未完了</option>
                <option value="done">完了</option>
              </select>
            </label>
          </div>

          <div className="form-actions">
            <button className="primary-button" type="submit" disabled={saving}>
              {saving ? '保存中' : editingId ? '更新' : '追加'}
            </button>
            {editingId && (
              <button type="button" className="ghost-button" onClick={resetForm}>
                キャンセル
              </button>
            )}
          </div>
        </form>

        <section className="list-panel" aria-labelledby="list-title">
          <div className="toolbar">
            <h2 id="list-title">一覧</h2>
            <div className="toolbar-fields">
              <label>
                検索
                <input
                  value={filters.search}
                  onChange={(event) => updateFilters('search', event.target.value)}
                  placeholder="タイトルで検索"
                />
              </label>
              <label>
                状態
                <select
                  value={filters.status}
                  onChange={(event) => updateFilters('status', event.target.value)}
                >
                  <option value="all">すべて</option>
                  <option value="todo">未完了</option>
                  <option value="done">完了</option>
                </select>
              </label>
              <label>
                ソート
                <select
                  value={filters.sort}
                  onChange={(event) => updateFilters('sort', event.target.value)}
                >
                  <option value="createdAt">作成日時</option>
                  <option value="deadline">締切日</option>
                  <option value="priority">優先度</option>
                </select>
              </label>
              <label>
                順序
                <select
                  value={filters.order}
                  onChange={(event) => updateFilters('order', event.target.value)}
                >
                  <option value="asc">昇順</option>
                  <option value="desc">降順</option>
                </select>
              </label>
            </div>
          </div>

          {loading ? (
            <p className="empty-state">読み込み中...</p>
          ) : todos.length === 0 ? (
            <p className="empty-state">該当するToDoはありません</p>
          ) : (
            <ul className="todo-list">
              {todos.map((todo) => {
                const id = getTodoId(todo);
                const completed = todo.status === 'done';

                return (
                  <li className="todo-item" key={id}>
                    <button
                      type="button"
                      className={`status-toggle ${completed ? 'is-done' : ''}`}
                      onClick={() => toggleStatus(todo)}
                      aria-label={`${todo.title}を${completed ? '未完了' : '完了'}にする`}
                    >
                      {completed ? '✓' : ''}
                    </button>
                    <div className="todo-content">
                      <div className="todo-title-row">
                        <h3 className={completed ? 'done-title' : ''}>{todo.title}</h3>
                        <span className={`badge ${todo.priority || 'medium'}`}>
                          {priorityLabels[todo.priority] || '中'}
                        </span>
                        <span className={`badge ${todo.status || 'todo'}`}>
                          {statusLabels[todo.status] || '未完了'}
                        </span>
                      </div>
                      <dl className="todo-meta">
                        <div>
                          <dt>締切</dt>
                          <dd>{formatDate(todo.deadline)}</dd>
                        </div>
                        <div>
                          <dt>作成</dt>
                          <dd>{formatDateTime(todo.createdAt)}</dd>
                        </div>
                      </dl>
                    </div>
                    <div className="item-actions">
                      <button type="button" className="ghost-button" onClick={() => startEdit(todo)}>
                        編集
                      </button>
                      <button type="button" className="danger-button" onClick={() => deleteTodo(todo)}>
                        削除
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </section>
    </main>
  );
}

export default App;
