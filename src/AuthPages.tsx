import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  BookOpen,
  ShieldCheck,
} from "lucide-react";
import { api, Feedback, Heading, useAction, useAuth, values } from "./lib";
import type { User } from "./lib";
export function Login() {
  const { setUser, demo } = useAuth(),
    [qs] = useSearchParams(),
    nav = useNavigate(),
    a = useAction();
  const [login, setLogin] = useState(""),
    [pass, setPass] = useState(""),
    [show, toggle] = useState(false);
  const next = qs.get("next");
  return (
    <div className="auth-wrap">
      <aside className="auth-art">
        <GraduationCap size={64} />
        <h2>
          Học tập cùng
          <br />
          TutorConnect.
        </h2>
        <p>Tìm gia sư, gửi yêu cầu và theo dõi lịch học của bạn.</p>
      </aside>
      <section className="auth-card">
        <h1>Chào mừng bạn trở lại !</h1>
        <p>Đăng nhập để kết nối và quản lý hành trình học tập của bạn.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const b = values(e);
            void a.act(async () => {
              const u = await api<User>("/login", "POST", {
                login,
                password: pass,
                remember: !!b.remember,
              });
              setUser(u);
              nav(
                next?.startsWith("/") && !next.startsWith("//") ? next : "/",
                { replace: true },
              );
            });
          }}
        >
          <label>
            Số điện thoại hoặc Email
            <input
              autoComplete="username"
              required
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              placeholder="Nhập số điện thoại hoặc email"
            />
          </label>
          <label>
            Mật khẩu
            <span className="password">
              <input
                autoComplete="current-password"
                type={show ? "text" : "password"}
                required
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                placeholder="Nhập mật khẩu của bạn"
              />
              <button
                type="button"
                aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                onClick={() => toggle(!show)}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>
          <div className="between">
            <label className="check">
              <input type="checkbox" name="remember" defaultChecked /> Ghi nhớ
              đăng nhập
            </label>
            <Link to="/reset">Quên mật khẩu?</Link>
          </div>
          <Feedback {...a} />
          <button className="btn" disabled={a.busy}>
            Đăng nhập ngay <ArrowRight size={18} />
          </button>
        </form>
        {demo && (
          <>
            <div className="divider">Tài khoản dùng thử</div>
            <div className="pair">
              {[
                ["Học viên", "hocvien", BookOpen],
                ["Gia sư", "giasu", GraduationCap],
              ].map(([label, id, Icon]) => {
                const I = Icon as typeof BookOpen;
                return (
                  <button
                    key={String(id)}
                    className="secondary"
                    onClick={() => {
                      setLogin(id + "@demo.vn");
                      setPass("TutorDemo123!");
                    }}
                  >
                    <I size={18} />
                    {String(label)}
                  </button>
                );
              })}
            </div>
          </>
        )}
        <p className="center">
          Chưa có tài khoản? <Link to="/register">Đăng ký ngay</Link>
        </p>
      </section>
    </div>
  );
}
export function Codes({ reset = false }: { reset?: boolean }) {
  const a = useAction(),
    [id, setId] = useState(""),
    [localMailbox, setLocalMailbox] = useState(false),
    [done, setDone] = useState(false),
    [draft, setDraft] = useState<Record<string, unknown>>({});
  async function issue(body: Record<string, unknown>) {
    setDraft(body);
    const result = await api<{ id: string; localMailbox: boolean }>(
      "/codes",
      "POST",
      body,
    );
    setLocalMailbox(result.localMailbox);
    setId(result.id);
  }
  return (
    <section className="panel narrow">
      <Heading
        title={
          done
            ? "Hoàn tất"
            : id
              ? "Nhập mã xác minh"
              : reset
                ? "Khôi phục mật khẩu"
                : "Tạo tài khoản"
        }
        back="/login"
      />
      {done ? (
        <>
          <ShieldCheck size={38} />
          <p>{reset ? "Đã đổi mật khẩu." : "Tài khoản đã sẵn sàng."}</p>
          <Link className="btn" to="/login">
            Đăng nhập ngay
          </Link>
        </>
      ) : id ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const b = values(e);
            void a.act(async () => {
              await api("/verify", "POST", { id, ...b });
              setDone(true);
            });
          }}
        >
          <p>
            {localMailbox ? (
              <>
                Mở <code>data/demo-mailbox.txt</code> để xem mã.
              </>
            ) : (
              "Kiểm tra mã xác minh trong email của bạn."
            )}{" "}
            Mã có hiệu lực 5 phút.
          </p>
          <label>
            Mã xác minh
            <input
              name="code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
            />
          </label>
          {reset && (
            <label>
              Mật khẩu mới
              <input
                name="password"
                type="password"
                minLength={8}
                maxLength={128}
                required
              />
            </label>
          )}
          <button className="btn" disabled={a.busy}>
            Xác minh
          </button>
          <button
            type="button"
            disabled={a.busy}
            onClick={() => void a.act(() => issue(draft), "Đã yêu cầu mã mới.")}
          >
            Gửi lại mã
          </button>
          <button type="button" onClick={() => setId("")}>
            Sửa thông tin
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const b = values(e);
            void a.act(() =>
              issue({
                ...b,
                consent: !!b.consent,
                purpose: reset ? "reset" : "register",
              }),
            );
          }}
        >
          {!reset && (
            <>
              <label>
                Vai trò
                <select name="role">
                  <option value="student">Phụ huynh / Học viên</option>
                  <option value="tutor">Gia sư</option>
                </select>
              </label>
              <label>
                Họ tên
                <input
                  name="name"
                  defaultValue={String(draft.name || "")}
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
                  defaultValue={String(draft.phone || "")}
                  required
                />
              </label>
            </>
          )}
          <label>
            Email
            <input
              name="email"
              type="email"
              defaultValue={String(draft.email || "")}
              required
            />
          </label>
          {!reset && (
            <>
              <label>
                Mật khẩu
                <input
                  type="password"
                  name="password"
                  minLength={8}
                  maxLength={128}
                  required
                />
              </label>
              <label className="check">
                <input name="consent" type="checkbox" required /> Tôi đồng ý với{" "}
                <Link to="/terms" target="_blank">
                  điều khoản sử dụng
                </Link>
              </label>
            </>
          )}
          <button className="btn" disabled={a.busy}>
            Nhận mã xác minh
          </button>
        </form>
      )}
      <Feedback {...a} />
    </section>
  );
}
export function Support() {
  const a = useAction(),
    { user } = useAuth(),
    [id, setId] = useState(0);
  return (
    <section className="panel narrow">
      <Heading title="Liên hệ hỗ trợ" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const b = values(e),
            form = e.currentTarget;
          void a.act(async () => {
            const t = await api<{ id: number }>("/support", "POST", b);
            form.reset();
            setId(t.id);
          });
        }}
      >
        <label>
          Email liên hệ
          <input
            type="email"
            name="email"
            required
            defaultValue={user?.email}
          />
        </label>
        <label>
          Nội dung cần hỗ trợ
          <textarea name="body" maxLength={1000} required />
        </label>
        <button className="btn" disabled={a.busy}>
          Gửi yêu cầu hỗ trợ
        </button>
      </form>
      <Feedback
        {...a}
        message={id ? "Đã ghi nhận yêu cầu #" + id : undefined}
      />
    </section>
  );
}
