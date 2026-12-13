import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode, FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  ChevronRight,
  CircleAlert,
  LoaderCircle,
} from "lucide-react";

export type User = {
  id: number;
  role: "student" | "tutor";
  name: string;
  email: string;
  phone: string;
  address: string;
};
export type Tutor = {
  user_id: number;
  name: string;
  subject: string;
  grades: string;
  bio: string;
  degree: string;
  achievement: string;
  area: string;
  lat: number | null;
  lon: number | null;
  photo: string | null;
  fee: number | null;
  score: number | null;
  ratings: number;
  favorite: number;
};
export type Profile = Tutor & {
  slots: Slot[];
  reviews: { stars: number; body: string; name: string }[];
};
export type Slot = { day: number; time: string };
export type Booking = {
  id: number;
  student: number;
  tutor: number;
  tutor_name: string;
  student_name: string;
  day: string;
  time: string;
  subject: string;
  grade: number;
  mode: string;
  address: string;
  contact: string;
  note: string;
  status: string;
  reason: string;
  stars: number | null;
  review: string | null;
};
export const statuses: Record<string, string> = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  completed: "Đã hoàn thành",
  declined: "Đã từ chối",
  cancelled: "Đã hủy",
};
export const Auth = createContext<{
  user: User | null;
  demo: boolean;
  setUser: (u: User | null) => void;
}>({ user: null, demo: false, setUser: () => {} });
export const useAuth = () => useContext(Auth);
export async function api<T>(
  url: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const r = await fetch("/api" + url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r
    .json()
    .catch(() => ({ error: "Máy chủ chưa phản hồi." }));
  if (!r.ok) {
    if (r.status === 401 && url !== "/login")
      window.dispatchEvent(new Event("session-ended"));
    throw new Error(data.error || "Không thể tải dữ liệu.");
  }
  return data;
}
export function useData<T>(url: string) {
  const [state, set] = useState<{ url: string; data?: T; error?: string }>({
      url: "",
    }),
    [version, update] = useState(0);
  useEffect(() => {
    let live = true;
    set({ url });
    api<T>(url)
      .then((data) => live && set({ url, data }))
      .catch((e) => live && set({ url, error: e.message }));
    return () => {
      live = false;
    };
  }, [url, version]);
  return {
    ...(state.url === url ? state : {}),
    reload: () => update((v) => v + 1),
  };
}
export function Load({
  error,
  reload,
}: {
  error?: string;
  reload: () => void;
}) {
  return error ? (
    <div className="notice" role="alert">
      <CircleAlert />
      {error} <button onClick={reload}>Thử lại</button>
    </div>
  ) : (
    <p className="loading" role="status">
      <LoaderCircle size={18} /> Đang tải…
    </p>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
export function Feedback({
  error,
  message,
}: {
  error?: string;
  message?: string;
}) {
  return error ? (
    <p className="error" role="alert">
      {error}
    </p>
  ) : message ? (
    <p className="success" role="status">
      {message}
    </p>
  ) : null;
}
export function useAction() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  async function act(fn: () => Promise<void>, success = "") {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
      setMessage(success);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Thao tác thất bại.");
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, message, act };
}
export const values = (e: FormEvent<HTMLFormElement>) =>
  Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
export const day = (offset = 0) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(
    new Date(Date.now() + offset * 86400000),
  );
export const displayDay = (s: string) =>
  new Date(s + "T12:00:00+07:00").toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  });
export function Heading({
  title,
  back = "/",
  children,
}: {
  title: string;
  back?: string;
  children?: ReactNode;
}) {
  return (
    <header className="heading">
      <Link className="back" to={back}>
        <ArrowLeft size={16} /> Quay lại
      </Link>
      <h1>{title}</h1>
      {children}
    </header>
  );
}
export function More({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="more" to={to}>
      {children}
      <ChevronRight size={16} />
    </Link>
  );
}
export function Avatar({ t }: { t: Pick<Tutor, "photo" | "name"> }) {
  return t.photo ? (
    <img className="portrait" alt={t.name} src={"/assets/" + t.photo} />
  ) : (
    <span className="portrait initials">
      {t.name
        .split(" ")
        .slice(-2)
        .map((w) => w[0])
        .join("")}
    </span>
  );
}
export function Brand() {
  return (
    <Link className="brand" to="/">
      <img src="/assets/logo.svg" alt="" />
      TutorConnect
    </Link>
  );
}
export function loginPath(next: string) {
  return "/login?next=" + encodeURIComponent(next);
}
export function Gate({
  role,
  children,
}: {
  role?: User["role"];
  children: ReactNode;
}) {
  const { user } = useAuth(),
    loc = useLocation();
  if (!user)
    return (
      <section className="panel narrow">
        <h1>Đăng nhập để tiếp tục</h1>
        <Link className="btn" to={loginPath(loc.pathname + loc.search)}>
          Đăng nhập ngay
        </Link>
      </section>
    );
  if (role && role !== user.role)
    return (
      <Empty>
        Trang này dành cho {role === "tutor" ? "gia sư" : "học viên"}.{" "}
        <Link to="/">Về trang chủ</Link>
      </Empty>
    );
  return <>{children}</>;
}
