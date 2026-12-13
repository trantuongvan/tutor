import { Router } from "express";
import { randomBytes, randomInt, createHash } from "node:crypto";
import { mkdirSync, appendFileSync } from "node:fs";
import path from "node:path";
import {
  one,
  run,
  password,
  matches,
  transaction,
  newProfile,
  demo,
  catalogOnly,
} from "./db.js";

export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}
export function string(value, max = 200, min = 1) {
  if (
    typeof value !== "string" ||
    value.trim().length < min ||
    value.trim().length > max
  )
    fail(400, "Vui lòng kiểm tra độ dài thông tin đã nhập.");
  return value.trim();
}
export function phone(value) {
  if (!/^0\d{9}$/.test(value))
    fail(400, "Nhập số điện thoại gồm 10 chữ số, bắt đầu bằng 0.");
  return value;
}
function email(value) {
  value = string(value, 160).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
    fail(400, "Địa chỉ email chưa hợp lệ.");
  return value;
}
function secret(value) {
  if (typeof value !== "string" || value.length < 8 || value.length > 128)
    fail(400, "Mật khẩu cần từ 8 đến 128 ký tự.");
  return value;
}
export const hash = (value) => createHash("sha256").update(value).digest("hex");
const cookie = "tc_session";
const publicFields = "u.id,u.name,u.email,u.phone,u.role,u.address";
export async function session(req, _res, next) {
  const token = req.headers.cookie
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith(cookie + "="))
    ?.slice(cookie.length + 1);
  req.token = hash(token || "");
  if (!token) return next();
  req.user = await one(
    "SELECT " +
      publicFields +
      " FROM sessions s JOIN users u ON u.id=s.uid WHERE s.token=? AND s.expires>? AND u.active=1",
    req.token,
    Date.now(),
  );
  next();
}
export function need(req, role) {
  if (!req.user) fail(401, "Vui lòng đăng nhập để tiếp tục.");
  if (role && req.user.role !== role)
    fail(403, "Tài khoản chưa có quyền thực hiện thao tác này.");
  return req.user;
}
async function signIn(res, uid, remember) {
  const token = randomBytes(32).toString("hex"),
    ttl = (remember ? 14 : 1) * 86400000;
  await run(
    "INSERT INTO sessions VALUES(?,?,?)",
    hash(token),
    uid,
    Date.now() + ttl,
  );
  res.cookie(cookie, token, {
    httpOnly: true,
    secure: !!process.env.VERCEL,
    sameSite: "lax",
    path: "/",
    ...(remember ? { maxAge: ttl } : {}),
  });
  return await one("SELECT " + publicFields + " FROM users u WHERE id=?", uid);
}
export const auth = Router();
auth.get("/session", (req, res) =>
  res.json({ user: req.user || null, demo, catalogOnly }),
);
const attempts = new Map();
auth.use((req, _res, next) => {
  if (
    req.method !== "POST" ||
    !["/login", "/codes", "/verify", "/support"].includes(req.path)
  )
    return next();
  const key = req.ip + req.path,
    now = Date.now(),
    recent = (attempts.get(key) || []).filter((t) => t > now - 60000);
  if (recent.length >= 30)
    fail(429, "Bạn đã thử nhiều lần. Vui lòng đợi một phút.");
  attempts.set(key, [...recent, now]);
  next();
});
auth.post("/login", async (req, res) => {
  const login = string(req.body.login, 160),
    pass = req.body.password;
  if (typeof pass !== "string" || pass.length < 1 || pass.length > 128)
    fail(400, "Vui lòng nhập mật khẩu hợp lệ.");
  const user = await one(
    "SELECT * FROM users WHERE active=1 AND (email=? OR phone=?)",
    login,
    login,
  );
  if (!user || !matches(pass, user.pass))
    fail(401, "Số điện thoại, email hoặc mật khẩu chưa đúng.");
  res.json(await signIn(res, user.id, req.body.remember === true));
});
auth.post("/logout", async (req, res) => {
  await run("DELETE FROM sessions WHERE token=?", req.token);
  res.clearCookie(cookie, { path: "/" }).json({ ok: true });
});
auth.post("/codes", async (req, res) => {
  const mailEnabled = process.env.RESEND_API_KEY && process.env.OTP_FROM;
  const localMailbox = demo && !process.env.VERCEL && !mailEnabled;
  if (!mailEnabled && !localMailbox)
    fail(503, "Kênh gửi mã qua email chưa được cấu hình.");
  const b = req.body,
    mail = email(b.email);
  if (!["register", "reset"].includes(b.purpose))
    fail(400, "Yêu cầu mã không hợp lệ.");
  let payload = {};
  if (b.purpose === "register") {
    if (!["tutor", "student"].includes(b.role) || b.consent !== true)
      fail(400, "Chọn vai trò và đồng ý điều khoản để đăng ký.");
    payload = {
      name: string(b.name, 80),
      role: b.role,
      pass: password(secret(b.password)),
      phone: phone(b.phone),
    };
    if (
      await one(
        "SELECT id FROM users WHERE email=? OR phone=?",
        mail,
        payload.phone,
      )
    )
      fail(409, "Email hoặc số điện thoại đã được sử dụng.");
  }
  const id = randomBytes(18).toString("hex"),
    code = String(randomInt(100000, 1000000)),
    exists = await one("SELECT id FROM users WHERE active=1 AND email=?", mail);
  if (b.purpose === "register" || exists) {
    await transaction(async () => {
      await run(
        "DELETE FROM codes WHERE email=? AND purpose=?",
        mail,
        b.purpose,
      );
      await run(
        "INSERT INTO codes(id,email,purpose,digest,payload,expires) VALUES(?,?,?,?,?,?)",
        id,
        mail,
        b.purpose,
        hash(code),
        JSON.stringify(payload),
        Date.now() + 300000,
      );
    });
    if (localMailbox) {
      const dir = path.resolve(process.env.MAILBOX_DIR || "./data");
      mkdirSync(dir, { recursive: true });
      appendFileSync(
        path.join(dir, "demo-mailbox.txt"),
        `${new Date().toISOString()} ${mail} ${b.purpose} ${code}\n`,
        { mode: 0o600 },
      );
    } else {
      const sent = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + process.env.RESEND_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.OTP_FROM,
          to: [mail],
          subject: "Mã xác minh TutorConnect",
          text: `Mã xác minh của bạn là ${code}. Mã có hiệu lực 5 phút.`,
        }),
      }).catch(() => null);
      if (!sent?.ok) {
        await run("DELETE FROM codes WHERE id=?", id);
        fail(503, "Chưa gửi được email xác minh. Vui lòng thử lại.");
      }
    }
  }
  res.json({ id, localMailbox });
});
auth.post("/verify", async (req, res) => {
  const b = req.body,
    c = await one("SELECT * FROM codes WHERE id=?", string(b.id, 60));
  if (!c || c.expires < Date.now() || c.attempts >= 5)
    fail(400, "Mã đã hết hiệu lực. Hãy yêu cầu mã mới.");
  if (hash(string(b.code, 6, 6)) !== c.digest) {
    await run("UPDATE codes SET attempts=attempts+1 WHERE id=?", c.id);
    fail(400, "Mã xác minh chưa đúng.");
  }
  await transaction(async () => {
    const consumed = await run(
      "DELETE FROM codes WHERE id=? AND expires>=? AND attempts<5",
      c.id,
      Date.now(),
    );
    if (Number(consumed.rowsAffected ?? consumed.changes) !== 1)
      fail(400, "Mã đã hết hiệu lực. Hãy yêu cầu mã mới.");
    if (c.purpose === "register") {
      const p = JSON.parse(c.payload);
      const id = (
        await run(
          "INSERT INTO users(email,phone,name,pass,role) VALUES(?,?,?,?,?)",
          c.email,
          p.phone,
          p.name,
          p.pass,
          p.role,
        )
      ).lastInsertRowid;
      if (p.role === "tutor") await newProfile(id);
    } else {
      const uid = (
        await one("SELECT id FROM users WHERE email=? AND active=1", c.email)
      )?.id;
      if (!uid) fail(400, "Tài khoản không khả dụng.");
      await run(
        "UPDATE users SET pass=? WHERE id=?",
        password(secret(b.password)),
        uid,
      );
      await run("DELETE FROM sessions WHERE uid=?", uid);
    }
  });
  res.json({ ok: true });
});
auth.post("/support", async (req, res) =>
  res.status(201).json({
    id: Number(
      (
        await run(
          "INSERT INTO tickets(email,body) VALUES(?,?)",
          email(req.body.email),
          string(req.body.body, 1000),
        )
      ).lastInsertRowid,
    ),
  }),
);
auth.put("/account", async (req, res) => {
  const u = need(req),
    b = req.body;
  await run(
    "UPDATE users SET name=?,phone=?,address=? WHERE id=?",
    string(b.name, 80),
    phone(b.phone),
    string(b.address ?? "", 200, 0),
    u.id,
  );
  res.json(
    await one("SELECT " + publicFields + " FROM users u WHERE id=?", u.id),
  );
});
auth.post("/password", async (req, res) => {
  const u = need(req);
  if (
    !matches(
      secret(req.body.current),
      (await one("SELECT pass FROM users WHERE id=?", u.id)).pass,
    )
  )
    fail(400, "Mật khẩu hiện tại chưa đúng.");
  await transaction(async () => {
    await run(
      "UPDATE users SET pass=? WHERE id=?",
      password(secret(req.body.password)),
      u.id,
    );
    await run("DELETE FROM sessions WHERE uid=? AND token<>?", u.id, req.token);
  });
  res.json({ ok: true });
});
auth.post("/account/close", async (req, res) => {
  const u = need(req);
  if (
    !matches(
      secret(req.body.password),
      (await one("SELECT pass FROM users WHERE id=?", u.id)).pass,
    )
  )
    fail(400, "Mật khẩu chưa đúng.");
  await transaction(async () => {
    await run("UPDATE users SET active=0 WHERE id=?", u.id);
    await run("DELETE FROM sessions WHERE uid=?", u.id);
    await run(
      "UPDATE bookings SET status='cancelled',reason='Tài khoản đã đóng' WHERE (student=? OR tutor=?) AND status IN ('pending','confirmed')",
      u.id,
      u.id,
    );
  });
  res.clearCookie(cookie, { path: "/" }).json({ ok: true });
});
