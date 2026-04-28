# Todo App

MERN stack todo application for home-server use. The app is designed to run on Docker Compose with a single public HTTP port, `5000`.

## Requirements

- Docker
- Docker Compose

For backup execution on the host or a backup container:

- `mongodump`
- `git`
- access to `https://github.com/jnymrks/todo_app_backup.git`

## Start

```bash
docker compose up --build
```

Open:

```text
http://localhost:5000
```

On the home server, replace `localhost` with the server IP:

```text
http://<home-server-ip>:5000
```

## Stop

```bash
docker compose down
```

MongoDB data is stored in the `mongo_data` Docker volume.

## API

```text
GET    /todos
GET    /todos/:id
POST   /todos
PUT    /todos/:id
DELETE /todos/:id
```

`GET /todos` supports:

```text
search=<title text>
status=todo|done
sort=deadline|createdAt|priority
order=asc|desc
```

Example:

```bash
curl "http://localhost:5000/todos?status=todo&sort=priority&order=asc"
```

## Development Notes

The project is intended to avoid host-level `npm install` where practical. Add server dependencies through Docker once the Compose environment exists:

```bash
docker compose run --rm server npm install <package-name>
```

The committed `package.json` and `package-lock.json` files are the source of truth for dependency versions.

## Backup

Backup destination:

```text
https://github.com/jnymrks/todo_app_backup.git
```

With the default Compose setup, MongoDB is not exposed on the host. Use the Compose-aware backup script:

```bash
BACKUP_REPO_URL="https://github.com/jnymrks/todo_app_backup.git" \
./scripts/backup-compose.sh
```

This script runs `mongodump` inside the `mongo` service and writes the compressed archive into the backup repository.

`scripts/backup-mongo.sh` is also available for environments where MongoDB is reachable through a normal MongoDB URI.

Example daily cron entry at 03:00:

```cron
0 3 * * * cd /path/to/todo_app && BACKUP_REPO_URL="https://github.com/jnymrks/todo_app_backup.git" ./scripts/backup-compose.sh >> /var/log/todo_app_backup.log 2>&1
```

## Restore

Download or clone the backup repository, then restore with `mongorestore`.

```bash
docker-compose exec -T mongo mongorestore --drop --gzip --archive < todo_app_backup_YYYY-MM-DD.archive.gz
```

For non-Compose environments, use `scripts/backup-mongo.sh` and restore with the matching `MONGO_URI`.

## Environment

Copy `.env.example` if you need host-level environment configuration:

```bash
cp .env.example .env
```

Do not commit `.env` or generated backup archives.
