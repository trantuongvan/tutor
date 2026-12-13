import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import express from "express";
process.env.DATABASE_PATH = ":memory:";
delete process.env.TURSO_DATABASE_URL;
delete process.env.VERCEL;
delete process.env.RESEND_API_KEY;
process.env.DEMO_MODE = "1";
const mailbox = mkdtempSync(path.join(tmpdir(), "tutor-test-"));
process.env.MAILBOX_DIR = mailbox;
const { api } = await import("../server/routes.js");
const { day, run, db } = await import("../server/db.js").then((m) => ({
  ...m,
  day: m.localDay,
}));
let server, url, student, tutor, other, booking;
async function req(endpoint, method = "GET", body, token) {
  const r = await fetch(url + endpoint, {
    method,
    headers: { "Content-Type": "application/json", Cookie: token || "" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return {
    status: r.status,
    data: await r.json(),
    token: r.headers.get("set-cookie")?.split(";")[0],
  };
}
const login = async (name) =>
  (
    await req("/login", "POST", {
      login: name + "@demo.vn",
      password: "TutorDemo123!",
    })
  ).token;
before(async () => {
  const app = express();
  app.use(api);
  await new Promise((ok) => {
    server = app.listen(0, "127.0.0.1", ok);
  });
  url = "http://127.0.0.1:" + server.address().port;
  student = await login("hocvien");
  tutor = await login("giasu");
  other = await login("ngoc");
});
after(async () => {
  await new Promise((ok) => server.close(ok));
  db.close();
  rmSync(mailbox, { recursive: true });
});
test("yêu cầu học, gửi lại, tranh chấp giờ, quyền từng bản ghi và chuyển trạng thái", async () => {
  const body = {
    key: "repeat",
    tutor: 2,
    grade: 12,
    contact: "0927182911",
    mode: "online",
    note: "Luyện từ vựng",
    day: day(3),
    time: "18:00",
  };
  assert.equal((await req("/bookings")).status, 401);
  assert.equal(
    (await req("/bookings", "POST", { ...body, grade: 0 }, student)).status,
    400,
  );
  const both = await Promise.all([
    req("/bookings", "POST", body, student),
    req("/bookings", "POST", body, student),
  ]);
  booking = both[0].data.id;
  assert.ok(booking);
  assert.equal(booking, both[1].data.id);
  assert.equal(
    (await req("/bookings", "POST", { ...body, key: "other" }, student)).status,
    409,
  );
  assert.equal(
    (await req("/bookings/" + booking, "GET", null, other)).status,
    404,
  );
  assert.equal(
    (
      await req(
        "/bookings/" + booking,
        "PATCH",
        { status: "confirmed" },
        student,
      )
    ).status,
    409,
  );
  assert.equal(
    (await req("/bookings/" + booking, "PATCH", { status: "confirmed" }, tutor))
      .data.status,
    "confirmed",
  );
  assert.equal(
    (await req("/bookings/" + booking, "PATCH", { status: "completed" }, tutor))
      .status,
    409,
  );
  await run("UPDATE bookings SET day=? WHERE id=?", day(-1), booking);
  assert.equal(
    (await req("/bookings/" + booking, "PATCH", { status: "completed" }, tutor))
      .data.status,
    "completed",
  );
  assert.equal(
    (
      await req(
        "/bookings/" + booking + "/review",
        "PUT",
        { stars: 5, body: "Tận tâm" },
        student,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await req(
        "/bookings/" + booking + "/review",
        "PUT",
        { stars: 5, body: "Lặp" },
        student,
      )
    ).status,
    409,
  );
  assert.equal((await req("/tutors/2")).data.reviews[0].body, "Tận tâm");
});
test("từ chối và hủy mở lại giờ trống", async () => {
  for (const [i, status] of ["declined", "cancelled"].entries()) {
    const body = {
      key: "release" + i,
      tutor: 2,
      grade: 10,
      contact: "0927182911",
      mode: "home",
      address: "Cầu Giấy",
      note: "",
      day: day(4),
      time: "14:00",
    };
    const id = (await req("/bookings", "POST", body, student)).data.id;
    assert.equal(
      (
        await req(
          "/bookings/" + id,
          "PATCH",
          { status, reason: "Đổi lịch" },
          i ? student : tutor,
        )
      ).data.status,
      status,
    );
    assert.ok(
      (await req("/tutors/2/available?day=" + body.day)).data.includes(
        body.time,
      ),
    );
  }
});
test("lưu gia sư, nhắn tin và phân quyền hồ sơ", async () => {
  assert.equal(
    (await req("/favorites/2", "PUT", { saved: true }, student)).status,
    200,
  );
  assert.equal((await req("/tutors/2", "GET", null, student)).data.favorite, 1);
  assert.equal(
    (await req("/threads/2", "POST", { body: "Chào cô" }, student)).status,
    201,
  );
  assert.equal(
    (await req("/threads/1", "GET", null, tutor)).data.messages[0].body,
    "Chào cô",
  );
  assert.equal((await req("/threads/1", "GET", null, other)).status, 403);
  assert.equal(
    (await req("/slots", "PUT", { slots: [] }, student)).status,
    403,
  );
  assert.equal(
    (await req("/verification", "POST", { front: "bad" }, tutor)).status,
    400,
  );
  assert.equal(
    (await req("/slots", "PUT", { slots: [{ day: 1, time: "08:00" }] }, other))
      .status,
    200,
  );
  assert.equal((await req("/tutors/3")).data.slots.length, 1);
});
test("đăng ký, OTP sai, đặt lại mật khẩu, vô hiệu phiên và đóng tài khoản", async () => {
  const mail = "moi@example.com",
    pass = "MatKhauMoi123",
    code = () =>
      readFileSync(path.join(mailbox, "demo-mailbox.txt"), "utf8")
        .trim()
        .split(" ")
        .at(-1);
  const c = (
    await req("/codes", "POST", {
      purpose: "register",
      email: mail,
      phone: "0912345500",
      password: pass,
      name: "Học viên mới",
      role: "student",
      consent: true,
    })
  ).data;
  assert.equal(
    (await req("/verify", "POST", { id: c.id, code: "000000" })).status,
    400,
  );
  assert.equal(
    (await req("/verify", "POST", { id: c.id, code: code() })).status,
    200,
  );
  const first = (await req("/login", "POST", { login: mail, password: pass }))
    .token;
  const reset = (await req("/codes", "POST", { purpose: "reset", email: mail }))
    .data;
  assert.equal(
    (
      await req("/verify", "POST", {
        id: reset.id,
        code: code(),
        password: pass + "2",
      })
    ).status,
    200,
  );
  assert.equal((await req("/session", "GET", null, first)).data.user, null);
  const second = (
    await req("/login", "POST", { login: mail, password: pass + "2" })
  ).token;
  assert.equal(
    (await req("/account/close", "POST", { password: pass + "2" }, second))
      .status,
    200,
  );
  assert.equal(
    (await req("/login", "POST", { login: mail, password: pass + "2" })).status,
    401,
  );
});
