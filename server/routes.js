import express from "express";
import { auth, session, need, fail, string, phone } from "./auth.js";
import {
  all,
  one,
  run,
  transaction,
  localDay,
  times,
  catalogOnly,
} from "./db.js";

export const api = express.Router();
api.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (catalogOnly && !["GET", "HEAD", "OPTIONS"].includes(req.method))
    fail(
      503,
      "Ứng dụng đang ở chế độ xem thử. Vui lòng quay lại khi cơ sở dữ liệu được kết nối.",
    );
  const origin = req.get("Origin");
  if (
    !["HEAD", "GET", "OPTIONS"].includes(req.method) &&
    origin &&
    new URL(origin).host !== req.get("host")
  )
    fail(403, "Nguồn yêu cầu không hợp lệ.");
  next();
});
api.use(
  express.json({ limit: "3mb" }),
  (req, _res, next) => {
    req.body ??= {};
    next();
  },
  session,
  auth,
);
function integer(v, min, max) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max)
    fail(400, "Giá trị không hợp lệ.");
  return n;
}
async function tutor(id) {
  const t = await one(
    "SELECT p.*,u.name FROM profiles p JOIN users u ON u.id=p.user_id WHERE u.active=1 AND p.user_id=?",
    id,
  );
  if (!t) fail(404, "Không tìm thấy gia sư.");
  return t;
}
async function catalog(uid) {
  return await all(
    `SELECT p.*,u.name,m.lat,m.lon, EXISTS(SELECT 1 FROM favorites f WHERE f.student=? AND f.tutor=u.id) favorite,
 (SELECT count(*) FROM reviews r JOIN bookings b ON b.id=r.booking WHERE b.tutor=u.id)+base_count AS ratings,
 round((base_score*base_count+COALESCE((SELECT sum(r.stars) FROM reviews r JOIN bookings b ON b.id=r.booking WHERE b.tutor=u.id),0))/NULLIF(base_count+(SELECT count(*) FROM reviews r JOIN bookings b ON b.id=r.booking WHERE b.tutor=u.id),0),1) AS score
 FROM profiles p JOIN users u ON u.id=p.user_id LEFT JOIN map_points m ON m.uid=u.id AND m.kind='teaching' WHERE u.active=1 ORDER BY u.id`,
    uid || 0,
  );
}
api.get("/tutors", async (req, res) => res.json(await catalog(req.user?.id)));
api
  .route("/map-points/:kind")
  .all((req, _res, next) => {
    const { kind } = req.params;
    if (kind !== "home" && kind !== "teaching")
      fail(404, "Không tìm thấy loại vị trí.");
    need(req, kind === "teaching" ? "tutor" : undefined);
    next();
  })
  .get(async (req, res) => {
    const point = await one(
      "SELECT lat,lon,label FROM map_points WHERE uid=? AND kind=?",
      req.user.id,
      req.params.kind,
    );
    res.json({ point: point ?? null });
  })
  .put(async (req, res) => {
    const { lat, lon } = req.body;
    const teaching = req.params.kind === "teaching";
    const label = string(req.body.label, teaching ? 100 : 200);
    if (
      !Number.isFinite(lat) ||
      Math.abs(lat) > 90 ||
      !Number.isFinite(lon) ||
      Math.abs(lon) > 180
    )
      fail(400, "Vị trí ngoài phạm vi bản đồ.");
    await transaction(async () => {
      if (teaching)
        await run(
          "UPDATE profiles SET area=? WHERE user_id=?",
          label,
          req.user.id,
        );
      else
        await run("UPDATE users SET address=? WHERE id=?", label, req.user.id);
      await run(
        "INSERT INTO map_points(uid,kind,lat,lon,label) VALUES(?,?,?,?,?) ON CONFLICT(uid,kind) DO UPDATE SET lat=excluded.lat,lon=excluded.lon,label=excluded.label",
        req.user.id,
        req.params.kind,
        lat,
        lon,
        label,
      );
    });
    res.json({ point: { lat, lon, label } });
  });
api.get("/tutors/:id", async (req, res) => {
  const id = integer(req.params.id, 1, 1e9);
  await tutor(id);
  res.json({
    ...(await catalog(req.user?.id)).find((t) => t.user_id === id),
    slots: await all(
      "SELECT day,time FROM slots WHERE tutor=? ORDER BY day,time",
      id,
    ),
    reviews: await all(
      "SELECT r.stars,r.body,u.name FROM reviews r JOIN bookings b ON r.booking=b.id JOIN users u ON u.id=b.student WHERE b.tutor=? ORDER BY b.id DESC",
      id,
    ),
  });
});
api.put("/favorites/:id", async (req, res) => {
  const u = need(req, "student"),
    id = (await tutor(req.params.id)).user_id;
  if (typeof req.body.saved !== "boolean")
    fail(400, "Trạng thái lưu không hợp lệ.");
  if (req.body.saved)
    await run("INSERT OR IGNORE INTO favorites VALUES(?,?)", u.id, id);
  else await run("DELETE FROM favorites WHERE student=? AND tutor=?", u.id, id);
  res.json({ ok: true });
});
api.put("/profile", async (req, res) => {
  const u = need(req, "tutor"),
    b = req.body;
  const grades = [
    ...new Set(
      string(b.grades, 30)
        .split(",")
        .map((s) => integer(s, 1, 12)),
    ),
  ]
    .sort((a, b) => a - b)
    .join(",");
  await run(
    "UPDATE profiles SET subject=?,grades=?,area=?,bio=?,degree=?,achievement=? WHERE user_id=?",
    string(b.subject, 50),
    grades,
    string(b.area, 100, 0),
    string(b.bio, 1500, 0),
    string(b.degree, 300, 0),
    string(b.achievement, 300, 0),
    u.id,
  );
  res.json({ ok: true });
});
api.put("/slots", async (req, res) => {
  const u = need(req, "tutor"),
    items = req.body.slots;
  if (!Array.isArray(items) || items.length > 42)
    fail(400, "Danh sách giờ chưa hợp lệ.");
  await transaction(async () => {
    await run("DELETE FROM slots WHERE tutor=?", u.id);
    for (const s of items) {
      if (!s || !times.includes(s.time)) fail(400, "Khung giờ chưa hợp lệ.");
      await run(
        "INSERT OR IGNORE INTO slots VALUES(?,?,?)",
        u.id,
        integer(s.day, 0, 6),
        s.time,
      );
    }
  });
  res.json({ ok: true });
});
function dateValue(v) {
  const day = string(v, 10, 10);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day ||
    day < localDay() ||
    day > localDay(120)
  )
    fail(400, "Chọn ngày trong 120 ngày tới.");
  return day;
}
async function available(tid, day, student) {
  const weekday = new Date(day + "T00:00:00Z").getUTCDay();
  return (
    await all(
      `SELECT time FROM slots WHERE tutor=? AND day=? AND time NOT IN(SELECT time FROM bookings WHERE (tutor=? OR student=?) AND day=? AND status IN ('pending','confirmed')) ORDER BY time`,
      tid,
      weekday,
      tid,
      student,
      day,
    )
  )
    .map((s) => s.time)
    .filter((t) => Date.parse(day + "T" + t + ":00+07:00") > Date.now());
}
api.get("/tutors/:id/available", async (req, res) =>
  res.json(
    await available(
      (await tutor(req.params.id)).user_id,
      dateValue(req.query.day),
      req.user?.id || 0,
    ),
  ),
);
const detail = `SELECT b.*,u.name AS tutor_name,s.name AS student_name,r.stars,r.body AS review FROM bookings b JOIN users u ON u.id=b.tutor JOIN users s ON s.id=b.student LEFT JOIN reviews r ON r.booking=b.id`;
async function booking(req) {
  const u = need(req);
  const b = await one(
    detail + " WHERE b.id=? AND (b.student=? OR b.tutor=?)",
    req.params.id,
    u.id,
    u.id,
  );
  if (!b) fail(404, "Không tìm thấy lịch trong tài khoản của bạn.");
  return b;
}
api.get("/bookings", async (req, res) => {
  const u = need(req);
  res.json(
    await all(
      detail +
        " WHERE b.student=? OR b.tutor=? ORDER BY b.day DESC,b.time DESC,b.id DESC",
      u.id,
      u.id,
    ),
  );
});
api.get("/bookings/:id", async (req, res) => res.json(await booking(req)));
api.post("/bookings", async (req, res) => {
  const u = need(req, "student"),
    b = req.body,
    key = string(b.key, 80),
    id = integer(b.tutor, 1, 1e9),
    p = await tutor(id);
  const day = dateValue(b.day),
    grade = integer(b.grade, 1, 12);
  if (
    !p.grades.split(",").includes(String(grade)) ||
    !["home", "online"].includes(b.mode)
  )
    fail(400, "Lớp hoặc hình thức không hợp lệ.");
  const address = b.mode === "home" ? string(b.address, 200) : "",
    contact = phone(b.contact),
    note = string(b.note, 600, 0);
  const result = await transaction(async () => {
    const old = await one(
      "SELECT id FROM bookings WHERE student=? AND request_key=?",
      u.id,
      key,
    );
    if (old) return { id: old.id, created: false };
    if (!(await available(id, day, u.id)).includes(b.time))
      fail(409, "Khung giờ này không còn trống. Vui lòng chọn lại.");
    const inserted = await run(
      "INSERT INTO bookings(student,tutor,day,time,subject,grade,mode,address,contact,note,request_key) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
      u.id,
      id,
      day,
      b.time,
      p.subject,
      grade,
      b.mode,
      address,
      contact,
      note,
      key,
    );
    return { id: Number(inserted.lastInsertRowid), created: true };
  });
  res.status(result.created ? 201 : 200).json({ id: result.id });
});
api.patch("/bookings/:id", async (req, res) => {
  const b = await booking(req),
    status = req.body.status;
  const allowed =
    req.user.role === "tutor"
      ? {
          pending: ["confirmed", "declined"],
          confirmed: ["completed", "cancelled"],
        }
      : { pending: ["cancelled"], confirmed: ["cancelled"] };
  if (b.status === status) return res.json(b);
  if (!allowed[b.status]?.includes(status))
    fail(409, "Trạng thái hiện tại chưa cho phép thao tác này.");
  if (
    status === "completed" &&
    Date.now() < Date.parse(b.day + "T" + b.time + ":00+07:00") + 90 * 60000
  )
    fail(409, "Chỉ hoàn thành sau khi kết thúc buổi học.");
  const reason = ["declined", "cancelled"].includes(status)
    ? string(req.body.reason, 300)
    : "";
  await run(
    "UPDATE bookings SET status=?,reason=? WHERE id=? AND status=?",
    status,
    reason,
    b.id,
    b.status,
  );
  res.json(await booking(req));
});
api.put("/bookings/:id/review", async (req, res) => {
  need(req, "student");
  const b = await booking(req);
  if (b.status !== "completed")
    fail(409, "Chỉ đánh giá được buổi học đã hoàn thành.");
  if (b.stars) fail(409, "Bạn đã đánh giá buổi học này.");
  await run(
    "INSERT INTO reviews VALUES(?,?,?)",
    b.id,
    integer(req.body.stars, 1, 5),
    string(req.body.body, 300, 0),
  );
  res.json({ ok: true });
});
async function partner(req) {
  const u = need(req),
    p = await one(
      "SELECT id,name,role FROM users WHERE active=1 AND id=?",
      req.params.id,
    );
  if (!p || p.role === u.role) fail(404, "Không tìm thấy cuộc trò chuyện.");
  if (
    u.role === "tutor" &&
    !(await one(
      "SELECT id FROM bookings WHERE tutor=? AND student=? UNION SELECT id FROM messages WHERE receiver=? AND sender=?",
      u.id,
      p.id,
      u.id,
      p.id,
    ))
  )
    fail(403, "Chưa có kết nối với học viên.");
  return p;
}
api.get("/threads", async (req, res) => {
  const u = need(req);
  res.json(
    await all(
      `WITH recent AS (SELECT *,CASE WHEN sender=? THEN receiver ELSE sender END peer FROM messages WHERE sender=? OR receiver=?) SELECT u.id,u.name,r.body,r.created FROM recent r JOIN users u ON u.id=r.peer WHERE u.active=1 AND r.id=(SELECT max(x.id) FROM recent x WHERE x.peer=r.peer) ORDER BY r.id DESC`,
      u.id,
      u.id,
      u.id,
    ),
  );
});
api.get("/threads/:id", async (req, res) => {
  const p = await partner(req);
  res.json({
    partner: p.name,
    messages: await all(
      "SELECT * FROM messages WHERE (sender=? AND receiver=?) OR (sender=? AND receiver=?) ORDER BY id",
      req.user.id,
      p.id,
      p.id,
      req.user.id,
    ),
  });
});
api.post("/threads/:id", async (req, res) => {
  const p = await partner(req);
  await run(
    "INSERT INTO messages(sender,receiver,body) VALUES(?,?,?)",
    req.user.id,
    p.id,
    string(req.body.body, 1200),
  );
  res.status(201).json({ ok: true });
});
api.get("/verification", async (req, res) => {
  const u = need(req, "tutor");
  res.json({
    state:
      (await one("SELECT state FROM verification WHERE uid=?", u.id))?.state ||
      "new",
  });
});
api.post("/verification", async (req, res) => {
  const u = need(req, "tutor"),
    b = req.body;
  const photos = [b.front, b.back].map((value) => {
    if (
      typeof value !== "string" ||
      !/^data:image\/(png|jpeg);base64,/.test(value)
    )
      fail(400, "Chọn ảnh PNG hoặc JPEG.");
    const buf = Buffer.from(value.split(",")[1] || "", "base64");
    if (
      buf.length > 1024 * 1024 ||
      !(
        buf.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" ||
        buf.subarray(0, 3).toString("hex") === "ffd8ff"
      )
    )
      fail(400, "Ảnh không hợp lệ hoặc vượt quá 1 MB.");
    return buf;
  });
  await run(
    "INSERT INTO verification(uid,front,back,legal_name) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET front=excluded.front,back=excluded.back,legal_name=excluded.legal_name,state='pending'",
    u.id,
    ...photos,
    string(b.name, 80),
  );
  res.json({ state: "pending" });
});
api.use((_req, res) =>
  res.status(404).json({ error: "Không tìm thấy tài nguyên." }),
);
api.use((err, _req, res, _next) => {
  const conflict = String(err.message).includes("UNIQUE constraint");
  const status = conflict ? 409 : err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({
    error: conflict
      ? "Thông tin đã tồn tại."
      : status === 500
        ? "Không thể lưu hoặc tải dữ liệu. Vui lòng thử lại."
        : err.message,
  });
});
