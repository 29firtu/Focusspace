# FocusSpace

A small study dashboard built with HTML, CSS, JavaScript, Express and MySQL.

## What works

- Add, view, complete and delete tasks. Task priorities are also saved.
- See total, completed and pending task counts on the dashboard.
- Use the existing Pomodoro timer, including start, pause and reset.
- Keep the existing theme, focus view, rain sound and study-history features.

Tasks are stored in MySQL. Timer preferences, theme and completed focus sessions
still use browser localStorage. Existing browser tasks are copied to MySQL once
when the app first connects. There are no accounts or logins.

## Setup on Windows

1. Start **MySQL** in the XAMPP Control Panel.
2. Open PowerShell in the working project folder.

```powershell
cd C:\Users\hp\Documents\Mydevelopmenet\project1\FocusSpace-FullStack
npm install
npm run db:init
npm start
```

Open http://localhost:3000. Press Ctrl+C in the terminal to stop the server.

The initializer creates `focusspace_db` and the `tasks` table if they do not
already exist. It leaves existing records in place. The local settings use
`localhost`, port `3306`, user `root` and an empty password. If your XAMPP
settings differ, update the connection values in `db.js` and `init-db.js`.

## Try it

1. Add a task from Dashboard or Tasks.
2. Check its box and watch the counts change.
3. Refresh the page. The task should still be there.
4. Delete the task using its delete button.
5. Start, pause and reset the Pomodoro timer.

## Tests

```powershell
npm test
npm run test:db
```

The first command checks the app logic and HTTP routes without a running
MySQL server. The second uses the local database to create, update and delete
its own temporary test task. Run `npm run db:init` first.

## Important files

- `server.js` serves the frontend and handles task requests.
- `db.js` provides the MySQL connection pool.
- `init-db.js` creates the database and task table when needed.
- `public/index.html` contains the dashboard and task forms.
- `public/style.css` contains the existing styles and task-count layout.
- `public/app.js` handles the timer, task requests and dashboard updates.
- `tests/` contains automated app and database checks.
- `package.json` lists dependencies and commands.

The original project and Stage 0 backup remain in the parent folder.
