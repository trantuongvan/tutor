import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { once } from "node:events";
test("SQLite giữ yêu cầu và phiên khi khởi động lại tiến trình Express", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "tutor-restart-"));
  let child;
  async function start() {
    child = spawn(process.execPath, ["server/main.js"], {
      env: {
        ...process.env,
        TURSO_DATABASE_URL: "",
        VERCEL: "",
        PORT: "0",
        HOST: "127.0.0.1",
        DATABASE_PATH: path.join(dir, "test.sqlite"),
        DEMO_MODE: "1",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const [line] = await once(child.stdout, "data");
    const url = String(line).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
    assert.ok(url);
    return url + "/api";
  }
  async function stop() {
    if (!child || child.exitCode !== null) return;
    const ended = once(child, "exit");
    child.kill();
    await ended;
    child = undefined;
  }
  try {
    let url = await start();
    const login = await fetch(url + "/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        login: "hocvien@demo.vn",
        password: "TutorDemo123!",
      }),
    });
    const cookie = login.headers.get("set-cookie").split(";")[0];
    const response = await fetch(url + "/bookings", {
      method: "POST",
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        tutor: 2,
        key: "restart",
        grade: 12,
        contact: "0927182911",
        day: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
        time: "14:00",
        mode: "online",
        note: "Kiểm tra lưu lịch",
      }),
    });
    assert.equal(response.status, 201);
    const { id } = await response.json();
    await stop();
    url = await start();
    const persisted = await fetch(url + "/bookings/" + id, {
      headers: { cookie },
    });
    assert.equal(persisted.status, 200);
    assert.equal((await persisted.json()).note, "Kiểm tra lưu lịch");
  } finally {
    await stop();
    rmSync(dir, { recursive: true });
  }
});
