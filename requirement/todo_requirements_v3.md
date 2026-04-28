# ToDoアプリ 要件定義 v3（MERNスタック・Docker運用前提）

## 1. 概要
個人利用を前提としたToDo管理アプリケーションを構築する。
ホームサーバー上で動作し、外部公開は想定しない。
利用範囲はローカルネットワーク内とする。

本バージョンでは、MERNスタックでの実装に加えて、DockerおよびDocker Composeによる環境統一を前提とする。
ホスト環境へのNode.js依存をできるだけ避け、依存関係の追加や実行確認も原則としてDockerコンテナ上で行う。

## 2. 技術スタック
- **クライアント**: React
- **サーバー**: Node.js + Express
- **データベース**: MongoDB
- **ODM**: Mongoose
- **インフラ**: Docker, Docker Compose
- **バックアップ**: mongodump, tar, GitHub Private Repository, cron

## 3. 利用環境
- ホームサーバー上で稼働する。
- ローカルネットワーク内からブラウザでアクセスする。
- 外部公開は行わない。
- HTTPSは必須とせず、HTTP通信を基本とする。
- 最終的なアプリケーションの公開ポートは `5000` の1ポートとする。

## 4. 機能要件

### 4.1 ToDo管理機能
以下のCRUD機能を提供する。

- ToDoの作成
- ToDoの一覧取得
- ToDoの詳細取得
- ToDoの更新
- ToDoの削除

### 4.2 検索・フィルタ・ソート
ToDo一覧では以下を利用できること。

- タイトル検索
- ステータスによるフィルタ
- 締切日によるソート
- 作成日時によるソート
- 優先度によるソート

検索対象は `title` のみとする。

### 4.3 削除確認
ToDoを削除する前に、ユーザーへ確認画面または確認ダイアログを表示する。
ユーザーが確認した場合のみ、削除を実行する。

削除方式は物理削除とする。
削除済みデータをDB上に保持する論理削除は行わない。

## 5. データ項目
各ToDoは以下の情報を持つ。

| 項目 | 型 | 必須 | 内容 |
| :--- | :--- | :--- | :--- |
| `title` | String | 必須 | ToDoのタイトル |
| `deadline` | Date | 任意 | 締切日 |
| `status` | String | 必須 | 状態 |
| `priority` | String | 必須 | 優先度 |
| `createdAt` | Date | 必須 | 作成日時 |
| `updatedAt` | Date | 必須 | 更新日時 |

### 5.1 status
`status` は以下の2種類とする。

| 表示名 | DB値 |
| :--- | :--- |
| 未完了 | `todo` |
| 完了 | `done` |

### 5.2 priority
`priority` は以下の3種類とする。

| 表示名 | DB値 |
| :--- | :--- |
| 高 | `high` |
| 中 | `medium` |
| 低 | `low` |

DB上では `high` / `medium` / `low` の文字列で保存する。
優先度ソート時は `high > medium > low` の順序で扱う。

### 5.3 deadline
`deadline` は任意項目とする。
締切日が不要なToDoでは未設定を許可する。

## 6. API設計

### 6.1 エンドポイント
APIはExpressサーバー上で提供する。
Reactアプリも同じExpressサーバーから配信し、公開ポートは `5000` に統一する。

| メソッド | エンドポイント | 内容 |
| :--- | :--- | :--- |
| GET | `/todos` | 一覧取得 |
| GET | `/todos/:id` | 詳細取得 |
| POST | `/todos` | 新規作成 |
| PUT | `/todos/:id` | 更新 |
| DELETE | `/todos/:id` | 削除 |

### 6.2 GET /todos クエリパラメータ

| パラメータ | 内容 | 例 |
| :--- | :--- | :--- |
| `search` | `title` を対象に部分一致検索 | `/todos?search=買い物` |
| `status` | 状態でフィルタ | `/todos?status=todo` |
| `sort` | ソート対象 | `/todos?sort=deadline` |
| `order` | 昇順・降順 | `/todos?sort=createdAt&order=desc` |

### 6.3 sort
`sort` で指定できる値は以下とする。

- `deadline`
- `createdAt`
- `priority`

### 6.4 order
`order` で指定できる値は以下とする。

- `asc`
- `desc`

指定がない場合のデフォルトは `asc` とする。

### 6.5 APIレスポンス
APIレスポンスはJSON形式とする。
エラー時もJSONで返却する。

例:

```json
{
  "error": "Todo not found"
}
```

## 7. 画面要件

### 7.1 画面構成
初期バージョンでは1画面構成とする。

画面には以下を配置する。

- ToDo追加フォーム
- 検索入力
- ステータスフィルタ
- ソート選択
- ToDo一覧
- ToDo編集機能
- ToDo削除機能

将来的な拡張で、詳細ページや設定ページなどに画面を分ける可能性はある。

### 7.2 ToDo追加フォーム
追加フォームでは以下を入力できること。

- タイトル
- 締切日
- 優先度
- ステータス

締切日は任意入力とする。

### 7.3 ToDo一覧
一覧では以下を確認できること。

- タイトル
- 締切日
- ステータス
- 優先度
- 作成日時

### 7.4 ToDo編集
既存のToDoについて、以下を更新できること。

- タイトル
- 締切日
- ステータス
- 優先度

### 7.5 ToDo削除
削除操作時には、削除確認画面または確認ダイアログを表示する。

## 8. Docker・開発環境要件

### 8.1 基本方針
開発・実行環境はDockerおよびDocker Composeで統一する。
ホスト環境で直接 `npm install` を実行する運用は原則避ける。

依存関係の追加は、原則として以下のようにDockerコンテナ上で実行する。

```bash
docker compose run --rm server npm install <package-name>
```

例:

```bash
docker compose run --rm server npm install mongoose dotenv
```

### 8.2 管理対象
Gitで管理するもの:

- `package.json`
- `package-lock.json`
- `Dockerfile`
- `docker-compose.yml`
- アプリケーションコード
- 要件定義
- バックアップスクリプト

Gitで管理しないもの:

- `node_modules`
- `.env`
- MongoDBの実データ
- 一時バックアップファイル

### 8.3 Docker Compose構成
Docker Composeでは以下のサービスを定義する。

- `server`: Node.js + Express。React build成果物も配信する。
- `mongo`: MongoDB。

公開ポートは `server` の `5000` のみとする。
MongoDBの `27017` は原則としてホストへ公開しない。
必要な場合のみ開発用途として一時的に公開する。

### 8.4 MongoDB永続化
MongoDBのデータはDocker Volumeで永続化する。

例:

```yaml
volumes:
  mongo_data:
```

### 8.5 環境変数
サーバーでは少なくとも以下の環境変数を使用する。

| 変数名 | 内容 | 例 |
| :--- | :--- | :--- |
| `PORT` | Expressの起動ポート | `5000` |
| `MONGO_URI` | MongoDB接続URI | `mongodb://mongo:27017/todo_app` |
| `NODE_ENV` | 実行環境 | `production` |

`.env` はGit管理しない。
代わりに `.env.example` を用意する。

## 9. 本番配信方針
本番運用ではReactをbuildし、Expressサーバーから静的ファイルとして配信する。

これにより、利用者は以下のURLでアプリケーションにアクセスできる。

```text
http://<home-server-ip>:5000
```

APIも同じポート上で提供する。

```text
http://<home-server-ip>:5000/todos
```

## 10. 非機能要件

### 10.1 パフォーマンス
- APIレスポンスは通常時1秒以内を目標とする。
- 初回ページ表示は通常時2秒以内を目標とする。

### 10.2 可用性
- 個人利用のため、高可用性構成は不要とする。
- 障害時は手動復旧を許容する。

### 10.3 ログ
- サーバーエラーはログに出力する。
- Dockerログで最低限の障害確認ができること。

## 11. セキュリティ要件
- 外部公開しない。
- ローカルネットワーク内利用を前提とする。
- ユーザー認証は不要。
- アクセス制御は不要。
- HTTPS化は将来課題とする。
- `.env` やバックアップ用認証情報をGit管理しない。

## 12. データ管理・バックアップ

### 12.1 バックアップ方針
コストをかけず、個人利用として十分なデータ保全を行うため、GitHub Private Repositoryをバックアップ先とする。

バックアップ先:

```text
https://github.com/jnymrks/todo_app_backup.git
```

### 12.2 バックアップ方法
以下の手順でバックアップする。

1. `mongodump` でMongoDBのダンプを取得する。
2. 取得したダンプを `tar.gz` 形式で圧縮する。
3. バックアップ用GitHub Private Repositoryへ追加する。
4. `git commit` する。
5. `git push` する。
6. `cron` で日次実行する。

### 12.3 バックアップ保存単位
バックアップファイル名には日付を含める。

例:

```text
todo_app_backup_2026-04-27.tar.gz
```

### 12.4 リストア
リストア手順は別途READMEに記載する。
基本的には `mongorestore` を使用してMongoDBへ復元する。

## 13. 拡張性
将来的に以下を検討する。

- ユーザー認証
- 複数ユーザー対応
- 詳細ページ
- 設定ページ
- UI改善
- 締切リマインド通知
- HTTPS化
- 外部公開
- バックアップ世代管理

## 14. 実装方針
実装は以下の順番で進める。

1. DockerfileとDocker Composeを作成する。
2. Dockerコンテナ上で依存関係を追加する。
3. MongoDB接続を実装する。
4. MongooseでTodoモデルを定義する。
5. ExpressでCRUD APIを実装する。
6. React画面を1画面構成で実装する。
7. React build成果物をExpressから配信する。
8. Docker Composeでアプリ全体を起動確認する。
9. バックアップスクリプトを作成する。
10. READMEに起動・停止・バックアップ・リストア手順を記載する。

## 15. 完了条件
以下を満たした時点で、本バージョンの実装完了とする。

- `docker compose up --build` でアプリが起動する。
- ブラウザで `http://<home-server-ip>:5000` にアクセスできる。
- ToDoを作成できる。
- ToDo一覧を表示できる。
- ToDoを更新できる。
- ToDoを削除できる。
- 削除前に確認が表示される。
- タイトル検索ができる。
- ステータスフィルタができる。
- 締切日、作成日時、優先度でソートできる。
- MongoDBデータがDocker Volumeに永続化される。
- バックアップ用Private Repositoryへバックアップをpushできる。
