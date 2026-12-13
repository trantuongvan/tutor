import { Nearby } from "./Nearby";
import {
  distance,
  fold,
  mapPlace,
  places,
  pointParams,
  teachingPoint,
} from "./map/locations";
import type { Place } from "./map/locations";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Compass,
  GraduationCap,
  Heart,
  LocateFixed,
  MapPin,
  MessageCircle,
  Search,
  SlidersHorizontal,
  Star,
} from "lucide-react";
import {
  api,
  Avatar,
  day,
  displayDay,
  Empty,
  Feedback,
  Heading,
  Load,
  loginPath,
  More,
  useAction,
  useAuth,
  useData,
} from "./lib";
import type { Booking, Profile, Tutor } from "./lib";

export function TutorCard({
  t,
  onChange,
  kmAway,
}: {
  t: Tutor;
  onChange: () => void;
  kmAway?: number;
}) {
  const { user } = useAuth(),
    nav = useNavigate(),
    a = useAction();
  return (
    <article className="tutor-card">
      <div className="card-top">
        <Link to={"/tutors/" + t.user_id}>
          <Avatar t={t} />
        </Link>
        <div className="card-info">
          <Link className="person" to={"/tutors/" + t.user_id}>
            {t.name}
          </Link>
          <p>
            Gia sư {t.subject} · Lớp {t.grades.split(",").join(", ")}
          </p>
          {kmAway !== undefined && (
            <p>
              {kmAway.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} km
              đến {t.lat == null ? "tâm khu vực dạy" : "vị trí dạy"}
            </p>
          )}
          {t.score ? (
            <span className="rating">
              <Star size={13} fill="currentColor" />
              <b>{t.score}</b> ({t.ratings})
            </span>
          ) : (
            <small>Chưa có đánh giá</small>
          )}
        </div>
        {user?.role !== "tutor" && (
          <button
            className={"icon heart " + (t.favorite ? "saved" : "")}
            aria-label={(t.favorite ? "Bỏ lưu " : "Lưu ") + t.name}
            disabled={a.busy}
            onClick={() => {
              if (!user)
                return nav(loginPath(location.pathname + location.search));
              void a.act(async () => {
                await api("/favorites/" + t.user_id, "PUT", {
                  saved: !t.favorite,
                });
                onChange();
              });
            }}
          >
            <Heart size={19} fill={t.favorite ? "currentColor" : "none"} />
          </button>
        )}
      </div>
      <div className="card-bottom">
        <div>
          {t.fee ? (
            <>
              <strong>{t.fee.toLocaleString("vi-VN")}đ</strong>
              <small>mỗi buổi 90 phút</small>
            </>
          ) : (
            <small>Hồ sơ gia sư</small>
          )}
        </div>
        <Link
          className="btn small"
          to={"/tutors/" + t.user_id + (user?.role === "tutor" ? "" : "/book")}
        >
          {user?.role === "tutor" ? "Xem hồ sơ" : "Đặt lịch"}
          <ArrowRight size={16} />
        </Link>
      </div>
      <Feedback {...a} />
    </article>
  );
}
function Upcoming() {
  const { user } = useAuth(),
    q = useData<Booking[]>("/bookings");
  const b = q.data
    ?.filter((x) => x.status === "confirmed" && x.day >= day())
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))[0];
  return (
    <div className="upcoming">
      <div className="section-head">
        <h2>
          {user?.role === "tutor" ? "Lịch dạy sắp tới" : "Lịch học sắp tới"}
        </h2>
        <More to="/bookings">Chi tiết</More>
      </div>
      {!q.data ? (
        <Load {...q} />
      ) : b ? (
        <Link className="appointment" to={"/bookings/" + b.id}>
          <div className="date-tile">
            <small>THÁNG {Number(b.day.slice(5, 7))}</small>
            <strong>{b.day.slice(8)}</strong>
          </div>
          <div>
            <small>
              ● {b.time} · {b.mode === "online" ? "Trực tuyến" : "Tại nhà"}
            </small>
            <b>
              {b.subject} · Lớp {b.grade}
            </b>
            <span>
              {user?.role === "tutor" ? b.student_name : b.tutor_name}
            </span>
          </div>
          <ChevronRight size={18} />
        </Link>
      ) : (
        <Empty>Chưa có buổi học sắp tới.</Empty>
      )}
    </div>
  );
}
export function Home() {
  const { user } = useAuth(),
    q = useData<Tutor[]>("/tutors");
  if (user?.role === "tutor") return <TutorHome />;
  return (
    <>
      <header className="greeting">
        <p>Chào {user?.name || "học viên ưu tú"}, hôm nay</p>
        <h1>mình cùng tiến bộ.</h1>
      </header>
      <div className="overview">
        <section className="radar-hero">
          <div className="rings" aria-hidden="true">
            <LocateFixed />
          </div>
          <span className="location-pill">
            <LocateFixed size={14} />
            {user?.address || "Chưa xác định vị trí"}
          </span>
          <h2>Quét gia sư quanh đây</h2>
          <p>Chọn khu vực để tìm gia sư phù hợp gần bạn</p>
          <Link className="light-btn" to="/nearby">
            <LocateFixed size={18} />
            Mở bản đồ gia sư
          </Link>
        </section>
        {user ? (
          <Upcoming />
        ) : (
          <section className="upcoming">
            <div className="section-head">
              <h2>Lịch học sắp tới</h2>
              <CalendarDays size={21} />
            </div>
            <p>Đăng nhập để xem lịch học và yêu cầu của bạn.</p>
            <More to="/login?next=/bookings">Mở lịch học</More>
          </section>
        )}
      </div>
      <div className="section-head">
        <h2>Gia sư dành cho bạn</h2>
        <More to="/tutors">Xem tất cả</More>
      </div>
      {!q.data ? (
        <Load {...q} />
      ) : (
        <div className="cards">
          {q.data.slice(0, 3).map((t) => (
            <TutorCard key={t.user_id} t={t} onChange={q.reload} />
          ))}
        </div>
      )}
    </>
  );
}
function TutorHome() {
  const q = useData<Booking[]>("/bookings"),
    pending = q.data?.filter((b) => b.status === "pending");
  return (
    <>
      <header className="greeting">
        <p>Chúc một ngày làm việc tràn đầy năng lượng</p>
        <h1>Xin chào, Gia sư</h1>
      </header>
      <div className="overview">
        <section className="radar-hero">
          <CalendarDays size={26} />
          <h2>{pending?.length ?? "…"} yêu cầu chờ duyệt</h2>
          <Link className="light-btn" to="/bookings?status=pending">
            Xem yêu cầu <ArrowRight size={16} />
          </Link>
        </section>
        <Upcoming />
      </div>
      <div className="section-head">
        <h2>Yêu cầu mới cần xử lý</h2>
        <More to="/availability">Lịch rảnh</More>
      </div>
      {!q.data ? (
        <Load {...q} />
      ) : pending?.length ? (
        <div className="list">
          {pending.map((b) => (
            <Link className="list-item" to={"/bookings/" + b.id} key={b.id}>
              <div>
                <b>{b.student_name}</b>
                <p>
                  {b.subject} · {displayDay(b.day)} · {b.time}
                </p>
              </div>
              <ChevronRight />
            </Link>
          ))}
        </div>
      ) : (
        <Empty>Đã xử lý hết yêu cầu.</Empty>
      )}
    </>
  );
}
export function Directory({
  saved = false,
  nearby = false,
}: {
  saved?: boolean;
  nearby?: boolean;
}) {
  const q = useData<Tutor[]>("/tutors"),
    [p, set] = useSearchParams();
  const center = saved
    ? null
    : (mapPlace(p) ?? (nearby && !p.has("all") ? places[0] : null));
  const radius = [2, 5, 10, 20].includes(Number(p.get("radius")))
    ? Number(p.get("radius"))
    : 5;
  function choosePoint(place: Place | null) {
    const next = new URLSearchParams(p);
    for (const key of ["lat", "lon", "place", "all"]) next.delete(key);
    if (place)
      Object.entries(pointParams(place)).forEach(([key, value]) =>
        next.set(key, value),
      );
    else next.set("all", "1");
    set(next, { replace: true });
  }
  function km(t: Tutor) {
    const point = teachingPoint(t);
    return point && center ? distance(point, center) : Infinity;
  }
  function change(key: string, value: string) {
    const n = new URLSearchParams(p);
    if (value) n.set(key, value);
    else n.delete(key);
    set(n, { replace: true });
  }
  const rows = q.data?.filter(
    (t) =>
      (!saved || t.favorite) &&
      (!center || km(t) <= radius) &&
      fold(t.name + " " + t.subject).includes(fold(p.get("q") || "")) &&
      (!p.get("subject") || t.subject === p.get("subject")) &&
      (!p.get("grade") || t.grades.split(",").includes(p.get("grade")!)) &&
      fold(t.area).includes(fold(p.get("area") || "")) &&
      fold(t.degree).includes(fold(p.get("degree") || "")) &&
      (!p.get("rated") || (t.score || 0) >= 4.5),
  );
  if (p.get("sort") === "rating")
    rows?.sort((a, b) => (b.score || 0) - (a.score || 0));
  else if (center) rows?.sort((a, b) => km(a) - km(b));
  return (
    <>
      <Heading
        title={
          saved
            ? "Gia sư yêu thích"
            : nearby
              ? "Quét gia sư quanh đây"
              : "Tìm gia sư"
        }
      />
      {!saved && (
        <Nearby
          tutors={rows ?? []}
          params={p}
          center={center}
          radius={radius}
          onPoint={choosePoint}
          onRadius={(r) => change("radius", r)}
          onQuery={(s) => change("q", s)}
        />
      )}
      <div className="directory">
        <aside className="filters panel">
          <h2>
            <SlidersHorizontal size={18} /> Bộ lọc
          </h2>
          <label>
            Môn học
            <select
              value={p.get("subject") || ""}
              onChange={(e) => change("subject", e.target.value)}
            >
              <option value="">Tất cả môn học</option>
              {[...new Set(q.data?.map((t) => t.subject))].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Cấp lớp
            <select
              value={p.get("grade") || ""}
              onChange={(e) => change("grade", e.target.value)}
            >
              <option value="">Tất cả cấp lớp</option>
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i + 1}>
                  Lớp {i + 1}
                </option>
              ))}
            </select>
          </label>
          <label>
            Khu vực
            <input
              value={p.get("area") || ""}
              onChange={(e) => change("area", e.target.value)}
              placeholder="Quận, thành phố"
            />
          </label>
          <label>
            Trình độ
            <input
              placeholder="Ví dụ: Thạc sĩ"
              value={p.get("degree") || ""}
              onChange={(e) => change("degree", e.target.value)}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!p.get("rated")}
              onChange={(e) => change("rated", e.target.checked ? "1" : "")}
            />{" "}
            Từ 4,5 sao
          </label>
          <button onClick={() => set({})}>Đặt lại</button>
        </aside>
        <section>
          {saved && (
            <label className="search-box">
              <Search />
              <input
                aria-label="Tìm theo tên hoặc môn học"
                value={p.get("q") || ""}
                onChange={(e) => change("q", e.target.value)}
                placeholder="Tìm theo tên hoặc môn học"
              />
            </label>
          )}
          <div className="between result-head">
            <b>{rows?.length ?? "…"} gia sư</b>
            <select
              aria-label="Sắp xếp"
              value={p.get("sort") || ""}
              onChange={(e) => change("sort", e.target.value)}
            >
              <option value="">Mặc định</option>
              <option value="rating">Đánh giá cao</option>
            </select>
          </div>
          {!q.data ? (
            <Load {...q} />
          ) : rows?.length ? (
            <div className="cards">
              {rows.map((t) => (
                <TutorCard
                  key={t.user_id}
                  t={t}
                  onChange={q.reload}
                  kmAway={center ? km(t) : undefined}
                />
              ))}
            </div>
          ) : (
            <Empty>
              Chưa tìm thấy gia sư phù hợp.{" "}
              <Link to="/tutors">Xem tất cả gia sư</Link>
            </Empty>
          )}
        </section>
      </div>
    </>
  );
}
export function TutorProfile() {
  const { id } = useParams(),
    q = useData<Profile>("/tutors/" + id),
    { user } = useAuth();
  if (!q.data) return <Load {...q} />;
  const t = q.data;
  return (
    <>
      <Heading title="Hồ sơ gia sư" back="/tutors" />
      <div className="two-col">
        <section className="panel profile-summary">
          <Avatar t={t} />
          <h2>{t.name}</h2>
          <p>
            {t.subject} · Lớp {t.grades}
          </p>
          <p>
            <MapPin size={16} />
            {t.area || "Chưa cập nhật khu vực"}
          </p>
          {t.score && (
            <span className="rating">
              <Star size={14} />
              {t.score} ({t.ratings})
            </span>
          )}
          {t.fee && (
            <p>
              <b>{t.fee.toLocaleString("vi-VN")}đ</b> / buổi 90 phút
            </p>
          )}
          {user?.role !== "tutor" && (
            <>
              <Link className="btn" to={"/tutors/" + id + "/book"}>
                Gửi yêu cầu học <ArrowRight size={17} />
              </Link>
              <Link className="secondary" to={"/messages/" + id}>
                <MessageCircle size={16} />
                Nhắn tin
              </Link>
            </>
          )}
        </section>
        <div className="stack">
          {[
            [BookOpen, "Giới thiệu bản thân", t.bio],
            [GraduationCap, "Bằng cấp và chứng chỉ", t.degree],
            [Compass, "Thành tích nổi bật", t.achievement],
          ].map(([Icon, title, body]) => {
            const I = Icon as typeof BookOpen;
            return (
              <section key={String(title)} className="panel">
                <h2>
                  <I size={20} /> {String(title)}
                </h2>
                <p>{String(body || "Gia sư chưa cập nhật.")}</p>
              </section>
            );
          })}
          <section className="panel">
            <h2>Đánh giá gia sư</h2>
            {t.reviews.length ? (
              t.reviews.map((r, i) => (
                <article key={i}>
                  <b>
                    {r.name} · {r.stars} ★
                  </b>
                  <p>{r.body}</p>
                </article>
              ))
            ) : (
              <p>Chưa có nhận xét mới.</p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
