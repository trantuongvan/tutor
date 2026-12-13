import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  CalendarDays,
  ChevronRight,
  FileCheck2,
  GraduationCap,
  Headphones,
  LogOut,
  LockKeyhole,
  Send,
} from "lucide-react";
import {
  api,
  Empty,
  Feedback,
  Heading,
  Load,
  useAction,
  useAuth,
  useData,
  values,
} from "./lib";
import type { Profile, Slot, User } from "./lib";

export function Account() {
  const { user, setUser } = useAuth(),
    nav = useNavigate(),
    a = useAction(),
    [closing, close] = useState(false);
  if (!user) return null;
  const links =
    user.role === "tutor"
      ? ([
          [GraduationCap, "Hồ sơ gia sư", "/profile"],
          [CalendarDays, "Lịch rảnh nhận dạy", "/availability"],
          [FileCheck2, "Xác minh danh tính", "/verification"],
        ] as const)
      : [];
  return (
    <>
      <Heading title="Tài khoản của tôi" />
      <div className="two-col">
        <aside className="panel account-links">
          <h2>{user.name}</h2>
          <p>{user.role === "tutor" ? "Gia sư" : "Phụ huynh / Học viên"}</p>
          {links.map(([Icon, title, to]) => (
            <Link to={to} key={to}>
              <Icon size={18} />
              {title}
              <ChevronRight size={16} />
            </Link>
          ))}
          <Link to="/password">
            <LockKeyhole size={18} />
            Đổi mật khẩu
            <ChevronRight size={16} />
          </Link>
          <Link to="/support">
            <Headphones size={18} />
            Liên hệ hỗ trợ
            <ChevronRight size={16} />
          </Link>
          <Link to="/terms">
            Điều khoản sử dụng
            <ChevronRight size={16} />
          </Link>
          <button
            onClick={() =>
              void a.act(async () => {
                await api("/logout", "POST");
                setUser(null);
                nav("/login");
              })
            }
          >
            <LogOut size={18} /> Đăng xuất
          </button>
        </aside>
        <section className="panel">
          <h2>Thông tin cá nhân</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = values(e);
              void a.act(
                async () => setUser(await api<User>("/account", "PUT", f)),
                "Đã lưu thông tin.",
              );
            }}
          >
            <label>
              Họ tên
              <input
                name="name"
                defaultValue={user.name}
                maxLength={80}
                required
              />
            </label>
            <label>
              Số điện thoại
              <input
                name="phone"
                type="tel"
                pattern="0[0-9]{9}"
                defaultValue={user.phone}
                required
              />
            </label>
            <label>
              Email
              <input value={user.email} readOnly />
            </label>
            <label>
              Địa chỉ
              <input
                name="address"
                maxLength={200}
                defaultValue={user.address}
              />
            </label>
            <Link to="/account/location">Chọn địa chỉ trên bản đồ</Link>
            <button className="btn" disabled={a.busy}>
              Lưu thông tin
            </button>
          </form>
          <Feedback {...a} />
          <button className="danger-text" onClick={() => close(!closing)}>
            {closing ? "Quay lại" : "Đóng tài khoản"}
          </button>
          {closing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = values(e);
                void a.act(async () => {
                  await api("/account/close", "POST", f);
                  setUser(null);
                  nav("/login");
                });
              }}
            >
              <p>
                Khi đóng tài khoản, các buổi đang chờ hoặc đã xác nhận của bạn
                sẽ bị hủy.
              </p>
              <label>
                Nhập mật khẩu để xác nhận
                <input type="password" name="password" required />
              </label>
              <button disabled={a.busy}>Xác nhận đóng tài khoản</button>
            </form>
          )}
        </section>
      </div>
    </>
  );
}
export function Password() {
  const a = useAction();
  return (
    <section className="panel narrow">
      <Heading title="Đổi mật khẩu" back="/account" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = values(e),
            form = e.currentTarget;
          void a.act(async () => {
            if (f.password !== f.repeat)
              throw Error("Mật khẩu nhập lại chưa khớp.");
            await api("/password", "POST", f);
            form.reset();
          }, "Đã đổi mật khẩu.");
        }}
      >
        <label>
          Mật khẩu hiện tại
          <input name="current" type="password" required />
        </label>
        <label>
          Mật khẩu mới
          <input
            type="password"
            name="password"
            minLength={8}
            maxLength={128}
            required
          />
        </label>
        <label>
          Nhập lại mật khẩu mới
          <input type="password" name="repeat" required />
        </label>
        <button disabled={a.busy} className="btn">
          Lưu mật khẩu
        </button>
      </form>
      <Feedback {...a} />
    </section>
  );
}
export function EditProfile() {
  const { user } = useAuth(),
    q = useData<Profile>("/tutors/" + user?.id),
    a = useAction();
  if (!q.data) return <Load {...q} />;
  const t = q.data;
  return (
    <section className="panel narrow">
      <Heading title="Cập nhật hồ sơ gia sư" back="/account" />
      <Link to="/profile/location">Xác nhận vị trí dạy trên bản đồ</Link>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = values(e);
          void a.act(async () => {
            await api("/profile", "PUT", f);
          }, "Đã cập nhật hồ sơ công khai.");
        }}
      >
        {(
          [
            ["subject", "Môn giảng dạy", 50],
            ["grades", "Cấp lớp (phân cách bằng dấu phẩy)", 30],
            ["area", "Khu vực dạy", 100],
            ["bio", "Giới thiệu bản thân", 1500],
            ["achievement", "Thành tích nổi bật", 300],
            ["degree", "Bằng cấp và chứng chỉ", 300],
          ] as const
        ).map(([key, label, max]) => (
          <label key={key}>
            {label}
            <textarea
              name={key}
              defaultValue={t[key]}
              maxLength={max}
              required={key === "subject" || key === "grades"}
            />
          </label>
        ))}
        <button className="btn" disabled={a.busy}>
          Lưu hồ sơ
        </button>
      </form>
      <Feedback {...a} />
      <Link to={"/tutors/" + user?.id}>Xem hồ sơ công khai →</Link>
    </section>
  );
}
const days = [
  "Chủ nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];
export function Availability() {
  const { user } = useAuth(),
    q = useData<Profile>("/tutors/" + user?.id);
  return !q.data ? <Load {...q} /> : <SlotEditor initial={q.data.slots} />;
}
function SlotEditor({ initial }: { initial: Slot[] }) {
  const [slots, set] = useState(initial),
    a = useAction();
  return (
    <section className="panel">
      <Heading title="Lịch rảnh nhận dạy" back="/account" />
      <p>
        Chọn các giờ bắt đầu có thể nhận học viên hằng tuần. Mỗi buổi kéo dài 90
        phút.
      </p>
      <div className="week">
        {[1, 2, 3, 4, 5, 6, 0].map((d) => (
          <fieldset key={d}>
            <legend>{days[d]}</legend>
            {["08:00", "10:00", "14:00", "16:00", "18:00", "20:00"].map(
              (time) => {
                const on = slots.some((s) => s.day === d && s.time === time);
                return (
                  <label className="check" key={time}>
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() =>
                        set(
                          on
                            ? slots.filter(
                                (s) => s.day !== d || s.time !== time,
                              )
                            : [...slots, { day: d, time }],
                        )
                      }
                    />
                    {time}
                  </label>
                );
              },
            )}
          </fieldset>
        ))}
      </div>
      <button
        disabled={a.busy}
        className="btn"
        onClick={() =>
          void a.act(async () => {
            await api("/slots", "PUT", { slots });
          }, "Đã lưu lịch nhận dạy.")
        }
      >
        Lưu lịch nhận dạy
      </button>
      <Feedback {...a} />
    </section>
  );
}
export function Verification() {
  const q = useData<{ state: string }>("/verification"),
    a = useAction();
  async function photo(file: FormDataEntryValue | null) {
    if (!(file instanceof File) || file.size > 1024 * 1024)
      throw Error("Mỗi ảnh tối đa 1 MB.");
    return new Promise<string>((yes, no) => {
      const r = new FileReader();
      r.onload = () => yes(String(r.result));
      r.onerror = () => no(Error("Không đọc được ảnh."));
      r.readAsDataURL(file);
    });
  }
  return (
    <section className="panel narrow">
      <Heading title="Xác minh danh tính" back="/account" />
      {!q.data ? (
        <Load {...q} />
      ) : q.data.state === "pending" ? (
        <p className="success">Đã nhận hồ sơ · Chờ kiểm tra</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void a.act(async () => {
              const [front, back] = await Promise.all([
                photo(f.get("front")),
                photo(f.get("back")),
              ]);
              await api("/verification", "POST", {
                front,
                back,
                name: f.get("name"),
              });
              q.reload();
            });
          }}
        >
          <p>
            Bản local dùng ảnh mẫu để thử luồng gửi hồ sơ. Mỗi ảnh PNG hoặc JPEG
            tối đa 1 MB.
          </p>
          <label>
            Họ tên trên giấy tờ
            <input name="name" required maxLength={80} />
          </label>
          {[
            ["front", "Mặt trước"],
            ["back", "Mặt sau"],
          ].map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                required
                type="file"
                accept="image/jpeg,image/png"
                name={key}
              />
            </label>
          ))}
          <button className="btn" disabled={a.busy}>
            Gửi hồ sơ xác minh
          </button>
        </form>
      )}
      <Feedback {...a} />
    </section>
  );
}
export function Threads() {
  const q =
    useData<{ id: number; name: string; body: string; created: string }[]>(
      "/threads",
    );
  return (
    <>
      <Heading title="Tin nhắn" />
      {!q.data ? (
        <Load {...q} />
      ) : q.data.length ? (
        <div className="list">
          {q.data.map((t) => (
            <Link className="list-item" key={t.id} to={"/messages/" + t.id}>
              <div>
                <b>{t.name}</b>
                <p>{t.body}</p>
              </div>
              <ChevronRight />
            </Link>
          ))}
        </div>
      ) : (
        <Empty>
          Chưa có cuộc trò chuyện. Bạn có thể nhắn tin từ hồ sơ gia sư hoặc chi
          tiết lịch học.
        </Empty>
      )}
    </>
  );
}
export function Thread() {
  const { id } = useParams(),
    { user } = useAuth(),
    q = useData<{
      partner: string;
      messages: { id: number; sender: number; body: string; created: string }[];
    }>("/threads/" + id),
    a = useAction();
  return (
    <section className="panel narrow">
      <Heading title={q.data?.partner || "Cuộc trò chuyện"} back="/messages" />
      {!q.data ? (
        <Load {...q} />
      ) : (
        <>
          <div className="between">
            <h2>Tin nhắn</h2>
            <button onClick={q.reload}>Làm mới</button>
          </div>
          <div className="messages">
            {q.data.messages.length ? (
              q.data.messages.map((m) => (
                <div
                  key={m.id}
                  className={"bubble " + (m.sender === user?.id ? "mine" : "")}
                >
                  <p>{m.body}</p>
                  <small>{m.created.slice(0, 16)} UTC</small>
                </div>
              ))
            ) : (
              <Empty>Gửi lời chào đầu tiên.</Empty>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = values(e),
                form = e.currentTarget;
              void a.act(async () => {
                await api("/threads/" + id, "POST", f);
                form.reset();
                q.reload();
              });
            }}
          >
            <label>
              Nội dung tin nhắn
              <textarea name="body" required maxLength={1200} />
            </label>
            <button className="btn" disabled={a.busy}>
              <Send size={16} /> Gửi tin nhắn
            </button>
          </form>
        </>
      )}
      <Feedback {...a} />
    </section>
  );
}
