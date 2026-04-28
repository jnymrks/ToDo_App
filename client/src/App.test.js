import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

const todos = [
  {
    _id: 'todo-1',
    title: '牛乳を買う',
    deadline: '2026-05-01T00:00:00.000Z',
    status: 'todo',
    priority: 'high',
    createdAt: '2026-04-27T08:30:00.000Z',
  },
  {
    _id: 'todo-2',
    title: '請求書を送る',
    deadline: null,
    status: 'done',
    priority: 'medium',
    createdAt: '2026-04-26T08:30:00.000Z',
  },
];

const jsonResponse = (body, ok = true) =>
  Promise.resolve({
    ok,
    json: () => Promise.resolve(body),
  });

beforeEach(() => {
  global.fetch = jest.fn((url, options = {}) => {
    if (!options.method || options.method === 'GET') {
      return jsonResponse(todos);
    }

    if (options.method === 'DELETE') {
      return jsonResponse({ message: 'Todo deleted' });
    }

    return jsonResponse({ _id: 'todo-3', ...JSON.parse(options.body) });
  });

  jest.spyOn(window, 'confirm').mockReturnValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('renders todos from the same-origin /todos API', async () => {
  render(<App />);

  expect(await screen.findByText('牛乳を買う')).toBeInTheDocument();
  expect(screen.getByText('請求書を送る')).toBeInTheDocument();
  await waitFor(() => {
    expect(screen.queryByText('読み込み中...')).not.toBeInTheDocument();
  });
  expect(global.fetch).toHaveBeenCalledWith('/todos?sort=createdAt&order=desc');
});

test('creates a todo with title, deadline, priority, and status', async () => {
  render(<App />);

  await screen.findByText('牛乳を買う');
  await waitFor(() => {
    expect(screen.queryByText('読み込み中...')).not.toBeInTheDocument();
  });
  await userEvent.type(screen.getByLabelText('タイトル'), '歯医者を予約');
  await userEvent.type(screen.getByLabelText('締切日'), '2026-05-10');
  await userEvent.selectOptions(screen.getByLabelText('優先度'), 'low');
  await userEvent.click(screen.getByRole('button', { name: '追加' }));

  await waitFor(() => {
    expect(global.fetch).toHaveBeenCalledWith(
      '/todos',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          title: '歯医者を予約',
          deadline: '2026-05-10',
          priority: 'low',
          status: 'todo',
        }),
      })
    );
  });
});

test('applies search, status filter, and sort query parameters', async () => {
  render(<App />);

  await screen.findByText('牛乳を買う');
  await waitFor(() => {
    expect(screen.queryByText('読み込み中...')).not.toBeInTheDocument();
  });
  await userEvent.type(screen.getByLabelText('検索'), '牛乳');
  await userEvent.selectOptions(screen.getByLabelText('状態'), 'todo');
  await userEvent.selectOptions(screen.getByLabelText('ソート'), 'deadline');
  await userEvent.selectOptions(screen.getByLabelText('順序'), 'asc');

  await waitFor(() => {
    expect(global.fetch).toHaveBeenLastCalledWith(
      '/todos?search=%E7%89%9B%E4%B9%B3&status=todo&sort=deadline&order=asc'
    );
  });
});

test('edits and deletes an existing todo', async () => {
  render(<App />);

  await screen.findByText('牛乳を買う');
  await waitFor(() => {
    expect(screen.queryByText('読み込み中...')).not.toBeInTheDocument();
  });
  await userEvent.click(screen.getAllByRole('button', { name: '編集' })[0]);
  await userEvent.clear(screen.getByLabelText('タイトル'));
  await userEvent.type(screen.getByLabelText('タイトル'), '牛乳と卵を買う');
  await userEvent.selectOptions(screen.getByLabelText('ステータス'), 'done');
  await userEvent.click(screen.getByRole('button', { name: '更新' }));

  await waitFor(() => {
    expect(global.fetch).toHaveBeenCalledWith(
      '/todos/todo-1',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({
          title: '牛乳と卵を買う',
          deadline: '2026-05-01',
          priority: 'high',
          status: 'done',
        }),
      })
    );
  });

  await userEvent.click(screen.getAllByRole('button', { name: '削除' })[0]);

  await waitFor(() => {
    expect(window.confirm).toHaveBeenCalledWith('「牛乳を買う」を削除しますか？');
    expect(global.fetch).toHaveBeenCalledWith('/todos/todo-1', { method: 'DELETE' });
  });
});
