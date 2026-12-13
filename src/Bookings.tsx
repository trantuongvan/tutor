import { useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Clock,
  MapPin,
  Star,
} from "lucide-react";
import { Calendar } from "./Calendar";
import {
  api,
  Avatar,
  day,
  displayDay,
  Empty,
  Feedback,
  Heading,
  Load,
  statuses,
  useAction,
  useAuth,
  useData,
  values,
} from "./lib";
import type { Booking, Profile } from "./lib";
export function Book() {
  const { id } = useParams(),
    q = useData<Profile>("/tutors/" + id),
    { user } = useAuth(),
    [date, setDate] = useState(day(1)),
    slots = useData<string[]>("/tutors/" + id + "/available?day=" + date),
    [mode, setMode] = useState("online"),
    [key] = useState(() => crypto.randomUUID()),
    a = useAction(),
    nav = useNavigate();
  if (!q.data) return <Load {...q} />;
  const t = q.data;
  return (
    <>
      <Heading title="Đặt lịch gia sư" back={"/tutors/" + id} />
      <div className="two-col">
        <aside className="panel profile-summary">
          <Avatar t={t} />
          <h2>{t.name}</h2>
          <p>
            Gia sư {t.subject} · Lớp {t.grades}
          </p>
          <p>
            <Clock size={16} />
            90 phút / buổi
          </p>
        </aside>
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            const b = values(e);
            void a.act(async () => {
              try {
                const r = await api<{ id: number }>("/bookings", "POST", {
                  ...b,
                  key,
                  tutor: Number(id),
                  grade: Number(b.grade),
                  mode,
                  day: date,
                });
                nav("/bookings/" + r.id + "?sent=1", { replace: true });
              } catch (err) {
                slots.reload();
                throw err;
              }
            });
          }}
        >
          <h2>Môn học và hình thức</h2>
          <label>
            Môn học
            <input readOnly value={t.subject} />
          </label>
          <label>
            Chọn lớp
            <select name="grade">
              {t.grades.split(",").map((g) => (
                <option key={g} value={g}>
                  Lớp {g}
                </option>
              ))}
            </select>
          </label>
          <label>
            Hình thức học tập
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="online">Học trực tuyến</option>
              <option value="home">Học trực tiếp tại nhà</option>
            </select>
          </label>
          {mode === "home" && (
            <label>
              Địa chỉ buổi học
              <input
                name="address"
                required
                maxLength={200}
                defaultValue={user?.address}
              />
            </label>
          )}
          <h2>Ngày và khung giờ</h2>
          <label>
            Ngày học
            <input
              type="date"
              value={date}
              min={day()}
              max={day(120)}
              onChange={(e) => {
                if (e.target.value) setDate(e.target.value);
              }}
              required
            />
          </label>
          {!slots.data ? (
            <Load {...slots} />
          ) : slots.data.length ? (
            <label>
              Khung giờ trống
              <select name="time" key={date}>
                {slots.data.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          ) : (
            <Empty>Ngày này hết giờ trống. Vui lòng chọn ngày khác.</Empty>
          )}
          <h2>Thông tin liên hệ</h2>
          <label>
            Số điện thoại
            <input
              type="tel"
              name="contact"
              pattern="0[0-9]{9}"
              defaultValue={user?.phone}
              required
            />
          </label>
          <label>
            Mục tiêu học tập và ghi chú
            <textarea
              name="note"
              maxLength={600}
              placeholder="Nội dung bạn muốn học cùng gia sư"
            />
          </label>
          <Feedback {...a} />
          <button className="btn" disabled={a.busy || !slots.data?.length}>
            Gửi yêu cầu học <ArrowRight size={16} />
          </button>
        </form>
      </div>
    </>
  );
}
export function Schedule() {
  const q = useData<Booking[]>("/bookings"),
    { user } = useAuth(),
    [p, set] = useSearchParams(),
    status = p.get("status") || "",
    date = p.get("date") || "";
  const rows = q.data?.filter(
    (b) => (!status || b.status === status) && (!date || b.day === date),
  );
  return (
    <>
      <Heading
        title={
          user?.role === "tutor" ? "Lịch dạy và yêu cầu" : "Lịch học của tôi"
        }
      />
      {q.data && (
        <Calendar
          bookings={q.data.filter((b) => !status || b.status === status)}
          selected={date}
          select={(d) => set({ status, date: d })}
        />
      )}
      <div className="toolbar">
        <label>
          Trạng thái
          <select
            aria-label="Trạng thái"
            value={status}
            onChange={(e) => set({ status: e.target.value, date })}
          >
            <option value="">Tất cả lịch</option>
            {Object.entries(statuses).map(([s, v]) => (
              <option key={s} value={s}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ngày học
          <input
            type="date"
            value={date}
            onChange={(e) => set({ status, date: e.target.value })}
          />
        </label>
        <button onClick={() => set({})}>Đặt lại</button>
      </div>
      {!q.data ? (
        <Load {...q} />
      ) : rows?.length ? (
        <div className="booking-grid">
          {rows.map((b) => (
            <Link key={b.id} className="booking-card" to={"/bookings/" + b.id}>
              <div className="between">
                <span className={"status " + b.status}>
                  {statuses[b.status]}
                </span>
                <small>#{b.id}</small>
              </div>
              <h2>
                {b.subject} · Lớp {b.grade}
              </h2>
              <p>{user?.role === "tutor" ? b.student_name : b.tutor_name}</p>
              <div className="line">
                <CalendarDays size={16} />
                {displayDay(b.day)}
              </div>
              <div className="line">
                <Clock size={16} />
                {b.time} · 90 phút <ChevronRight size={16} />
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <Empty>Chưa có lịch phù hợp.</Empty>
      )}
    </>
  );
}
export function BookingDetail() {
  const { id } = useParams(),
    q = useData<Booking>("/bookings/" + id),
    [params] = useSearchParams(),
    { user } = useAuth(),
    [action, setAction] = useState(""),
    a = useAction();
  if (!q.data)
    return (
      <>
        <Heading title="Chi tiết lịch" back="/bookings" />
        <Load {...q} />
      </>
    );
  const b = q.data,
    tutor = user?.role === "tutor";
  const actions: Record<string, string> = {
    confirmed: "Xác nhận lịch",
    declined: "Từ chối yêu cầu",
    cancelled: "Hủy lịch",
    completed: "Hoàn thành buổi học",
  };
  const possible =
    b.status === "pending"
      ? tutor
        ? ["confirmed", "declined"]
        : ["cancelled"]
      : b.status === "confirmed"
        ? tutor &&
          Date.now() >= Date.parse(b.day + "T" + b.time + ":00+07:00") + 5400000
          ? ["completed", "cancelled"]
          : ["cancelled"]
        : [];
  return (
    <>
      <Heading
        title={
          params.has("sent") && b.status === "pending"
            ? "Đã gửi yêu cầu"
            : "Chi tiết lịch #" + id
        }
        back="/bookings"
      />
      <div className="two-col">
        <section className="panel">
          <span className={"status " + b.status}>{statuses[b.status]}</span>
          <h2>
            {b.subject} · Lớp {b.grade}
          </h2>
          <p>
            {tutor ? "Học viên" : "Gia sư"} ·{" "}
            {tutor ? b.student_name : b.tutor_name}
          </p>
          <div className="info-lines">
            <p>
              <CalendarDays />
              {displayDay(b.day)}
            </p>
            <p>
              <Clock />
              {b.time} · 90 phút
            </p>
            <p>
              <MapPin />
              {b.mode === "online" ? "Học trực tuyến" : b.address}
            </p>
          </div>
          <p>Số liên hệ · {b.contact}</p>
          {b.note && <p>Ghi chú · {b.note}</p>}
          {b.reason && <p>Lý do · {b.reason}</p>}
          <Link to={"/messages/" + (tutor ? b.student : b.tutor)}>
            Nhắn tin cho {tutor ? "học viên" : "gia sư"} →
          </Link>
        </section>
        <section className="panel">
          <h2>Trạng thái yêu cầu</h2>
          <p>
            {
              {
                pending: "Gia sư đang chờ xử lý yêu cầu học.",
                confirmed: "Gia sư đã xác nhận buổi học.",
                completed: "Buổi học đã hoàn thành.",
                cancelled: "Lịch học đã hủy.",
                declined: "Gia sư đã từ chối yêu cầu.",
              }[b.status]
            }
          </p>
          {!action ? (
            <div className="stack">
              {possible.map((s) => (
                <button
                  key={s}
                  className={
                    ["confirmed", "completed"].includes(s) ? "btn" : "secondary"
                  }
                  onClick={() => setAction(s)}
                >
                  {actions[s]}
                </button>
              ))}
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = values(e);
                void a.act(async () => {
                  await api("/bookings/" + id, "PATCH", {
                    status: action,
                    reason: f.reason,
                  });
                  setAction("");
                  q.reload();
                }, "Đã cập nhật lịch.");
              }}
            >
              <h3>{actions[action]}?</h3>
              {["declined", "cancelled"].includes(action) && (
                <label>
                  Lý do
                  <textarea name="reason" required maxLength={300} />
                </label>
              )}
              <button className="btn" disabled={a.busy}>
                Đồng ý
              </button>
              <button type="button" onClick={() => setAction("")}>
                Quay lại
              </button>
            </form>
          )}
          {b.status === "completed" && !tutor && !b.stars && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = values(e);
                void a.act(async () => {
                  await api("/bookings/" + id + "/review", "PUT", {
                    stars: Number(f.stars),
                    body: f.body,
                  });
                  q.reload();
                }, "Đã gửi đánh giá.");
              }}
            >
              <h3>Buổi học hôm nay thế nào?</h3>
              <label>
                Số sao
                <select name="stars">
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} sao
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Chia sẻ cảm nhận
                <textarea name="body" maxLength={300} />
              </label>
              <button className="btn" disabled={a.busy}>
                Gửi đánh giá
              </button>
            </form>
          )}
          {!!b.stars && (
            <p>
              <Star size={16} />
              {b.stars} sao · {b.review}
            </p>
          )}
          <Feedback {...a} />
          <Link className="more" to="/bookings">
            Xem tất cả lịch <ArrowRight size={15} />
          </Link>
        </section>
      </div>
    </>
  );
}
