import { DatabaseSync } from "node:sqlite";
import { scryptSync, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";

export const demo = (process.env.DEMO_MODE ?? "1") === "1";
const file = process.env.DATABASE_PATH || "./data/tutor.sqlite";
if (file !== ":memory:") mkdirSync(path.dirname(file), { recursive: true });
export const db = new DatabaseSync(file);
db.exec(`
 PRAGMA foreign_keys=ON;
 PRAGMA journal_mode=WAL;
 PRAGMA busy_timeout=4000;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL COLLATE NOCASE, phone TEXT UNIQUE, pass TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('student','tutor')), address TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS profiles(user_id INTEGER PRIMARY KEY REFERENCES users, subject TEXT NOT NULL, grades TEXT NOT NULL, bio TEXT NOT NULL DEFAULT '', area TEXT NOT NULL DEFAULT '', degree TEXT NOT NULL DEFAULT '', achievement TEXT NOT NULL DEFAULT '', photo TEXT, fee INTEGER, base_score REAL DEFAULT 0, base_count INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS slots(tutor INTEGER REFERENCES users, day INTEGER NOT NULL, time TEXT NOT NULL, PRIMARY KEY(tutor,day,time));
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid INTEGER REFERENCES users, expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS favorites(student INTEGER REFERENCES users, tutor INTEGER REFERENCES profiles, PRIMARY KEY(student,tutor));
 CREATE TABLE IF NOT EXISTS bookings(id INTEGER PRIMARY KEY, student INTEGER NOT NULL REFERENCES users, tutor INTEGER NOT NULL REFERENCES profiles, day TEXT NOT NULL, time TEXT NOT NULL, subject TEXT NOT NULL, grade INTEGER NOT NULL, mode TEXT NOT NULL, address TEXT NOT NULL, contact TEXT NOT NULL, note TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','declined','cancelled','completed')), reason TEXT NOT NULL DEFAULT '', request_key TEXT NOT NULL, UNIQUE(student,request_key));
 CREATE UNIQUE INDEX IF NOT EXISTS booked_tutor ON bookings(tutor,day,time) WHERE status IN ('pending','confirmed');
 CREATE UNIQUE INDEX IF NOT EXISTS booked_student ON bookings(student,day,time) WHERE status IN ('pending','confirmed');
 CREATE TABLE IF NOT EXISTS reviews(booking INTEGER PRIMARY KEY REFERENCES bookings, stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5), body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, sender INTEGER NOT NULL REFERENCES users, receiver INTEGER NOT NULL REFERENCES users, body TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY, email TEXT NOT NULL, body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS codes(id TEXT PRIMARY KEY, email TEXT NOT NULL, purpose TEXT NOT NULL, digest TEXT NOT NULL, payload TEXT NOT NULL, expires INTEGER NOT NULL, attempts INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS verification(uid INTEGER PRIMARY KEY REFERENCES users, front BLOB NOT NULL, back BLOB NOT NULL, legal_name TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'pending');
 CREATE TABLE IF NOT EXISTS init(key TEXT PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS map_points(
   uid INTEGER NOT NULL REFERENCES users, kind TEXT NOT NULL CHECK(kind IN ('home','teaching')),
   lat REAL NOT NULL CHECK(lat BETWEEN -90 AND 90), lon REAL NOT NULL CHECK(lon BETWEEN -180 AND 180),
   label TEXT NOT NULL, PRIMARY KEY(uid,kind)
 );
 CREATE TRIGGER IF NOT EXISTS clear_moved_home AFTER UPDATE OF address ON users
 WHEN OLD.address<>NEW.address BEGIN DELETE FROM map_points WHERE uid=NEW.id AND kind='home'; END;
 CREATE TRIGGER IF NOT EXISTS clear_moved_teaching AFTER UPDATE OF area ON profiles
 WHEN OLD.area<>NEW.area BEGIN DELETE FROM map_points WHERE uid=NEW.user_id AND kind='teaching'; END;
`);
export const one = (sql, ...args) => db.prepare(sql).get(...args);
export const all = (sql, ...args) => db.prepare(sql).all(...args);
export const run = (sql, ...args) => db.prepare(sql).run(...args);
export function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
export function password(value, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + scryptSync(value, salt, 64).toString("hex");
}
export function matches(value, stored) {
  return timingSafeEqual(
    Buffer.from(password(value, stored.split(":")[0])),
    Buffer.from(stored),
  );
}
export const times = ["08:00", "10:00", "14:00", "16:00", "18:00", "20:00"];
export function newProfile(
  uid,
  subject = "Tiếng Anh",
  area = "",
  photo = null,
  fee = null,
  count = 0,
) {
  run(
    "INSERT INTO profiles(user_id,subject,grades,area,photo,fee,base_score,base_count) VALUES(?,?,?,?,?,?,?,?)",
    uid,
    subject,
    "10,11,12",
    area,
    photo,
    fee,
    count ? 4.9 : 0,
    count,
  );
}
export function localDay(offset = 0) {
  const d = new Date(Date.now() + offset * 86400000);
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(d);
}
if (demo && !one("SELECT key FROM init WHERE key='demo-v1'"))
  transaction(() => {
    const pass = password("TutorDemo123!");
    const add = (email, phone, name, role) =>
      Number(
        run(
          "INSERT INTO users(email,phone,name,pass,role) VALUES(?,?,?,?,?)",
          email,
          phone,
          name,
          pass,
          role,
        ).lastInsertRowid,
      );
    const student = add(
      "hocvien@demo.vn",
      "0927182911",
      "Lê Minh Anh",
      "student",
    );
    const mai = add("giasu@demo.vn", "0901000001", "Hoàng Thị Mai", "tutor");
    const ngoc = add("ngoc@demo.vn", "0901000002", "Nguyễn Ánh Ngọc", "tutor");
    const binh = add("binh@demo.vn", "0901000003", "Trần Quốc Bình", "tutor");
    newProfile(mai, "Tiếng Anh", "Cầu Giấy, Hà Nội", "mai.png", 250000, 128);
    newProfile(ngoc, "Tiếng Anh", "Đống Đa, Hà Nội", "ngoc.png", 270000, 133);
    newProfile(binh, "Toán", "Cầu Giấy, Hà Nội", null, 150000);
    run(
      "UPDATE profiles SET bio=?, degree=?,achievement=? WHERE user_id=?",
      "Cô đồng hành cùng học sinh THPT củng cố ngữ pháp và luyện đề tiếng Anh theo mục tiêu của từng em.",
      "Thạc sĩ Sư phạm",
      "IELTS 8.0 Overall",
      mai,
    );
    for (const t of [mai, ngoc, binh])
      for (let d = 0; d < 7; d++)
        for (const time of ["08:00", "14:00", "18:00"])
          run("INSERT INTO slots VALUES(?,?,?)", t, d, time);
    for (const [day, status, key] of [
      [localDay(2), "confirmed", "demo-next"],
      [localDay(-2), "completed", "demo-past"],
    ])
      run(
        `INSERT INTO bookings(student,tutor,day,time,subject,grade,mode,address,contact,note,status,request_key) VALUES(?,?,?,'18:00','Tiếng Anh',12,'online','','0927182911','Ôn tập Tiếng Anh THPT',?,?)`,
        student,
        mai,
        day,
        status,
        key,
      );
    run("INSERT INTO init VALUES('demo-v1')");
  });
