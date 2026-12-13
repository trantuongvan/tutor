import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { Heart, HelpCircle, UserRound } from "lucide-react";
import { Auth, Brand, Empty, Gate, Heading, Load, useData } from "./lib";
import type { User } from "./lib";
import { Login, Codes, Support } from "./AuthPages";
import { LocationPicker, SavedLocation } from "./map/LocationPicker";
import { Home, Directory, TutorProfile } from "./Discover";
import { Book, BookingDetail, Schedule } from "./Bookings";
import {
  Account,
  Availability,
  EditProfile,
  Password,
  Verification,
  Threads,
  Thread,
} from "./Account";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "./style.css";

const mobileTabParents: Record<string, string> = {
  nearby: "/tutors",
  favorites: "/tutors",
  password: "/account",
  profile: "/account",
  availability: "/account",
  verification: "/account",
  support: "/account",
  terms: "/account",
};

function App() {
  const session = useData<{
      user: User | null;
      demo: boolean;
      catalogOnly: boolean;
    }>("/session"),
    [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(false),
    loc = useLocation();
  useEffect(() => {
    if (session.data) {
      setUser(session.data.user);
      setReady(true);
    }
  }, [session.data]);
  useEffect(() => {
    const ended = () => setUser(null);
    window.addEventListener("session-ended", ended);
    return () => window.removeEventListener("session-ended", ended);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  if (!ready) return <Load {...session} />;
  const authPage = ["/login", "/register", "/reset"].includes(loc.pathname),
    tutor = user?.role === "tutor";
  const section = loc.pathname.split("/")[1];
  const activeTab =
    tutor && section === "tutors"
      ? "/account"
      : (mobileTabParents[section] ?? "/" + section);
  const tabs = [
    ["/", "Trang chủ", "home"],
    ["/bookings", tutor ? "Lịch dạy" : "Lịch học", "calendar"],
    ...(tutor ? [] : [["/tutors", "Tìm gia sư", "search"]]),
    ["/messages", "Tin nhắn", "message"],
    ["/account", "Tài khoản", "account"],
  ];
  return (
    <Auth.Provider value={{ user, setUser, demo: !!session.data?.demo }}>
      <div className="app">
        <header className="topbar">
          <div className="top-inner">
            <Brand />
            {!authPage && (
              <nav className="desktop-nav" aria-label="Điều hướng chính">
                {tabs
                  .filter((t) => t[0] !== "/account")
                  .map(([to, label]) => (
                    <NavLink key={to} to={to} end={to === "/"}>
                      {label}
                    </NavLink>
                  ))}
              </nav>
            )}
            <div className="top-actions">
              {authPage ? (
                <Link to="/support">
                  <HelpCircle size={17} />
                  Trợ giúp
                </Link>
              ) : (
                <>
                  {!tutor && (
                    <Link
                      className="icon"
                      aria-label="Gia sư yêu thích"
                      to="/favorites"
                    >
                      <Heart size={21} />
                    </Link>
                  )}
                  {user ? (
                    <Link className="top-user" to="/account">
                      {user.email === "hocvien@demo.vn" ? (
                        <img alt="" src="/assets/student.png" />
                      ) : (
                        <UserRound size={19} />
                      )}
                      <span>{user.name}</span>
                    </Link>
                  ) : (
                    <Link className="btn small" to="/login">
                      Đăng nhập
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>
        </header>
        <main className="content" key={user?.id || 0}>
          {session.data?.catalogOnly && (
            <p role="status">
              Bản xem thử dùng hồ sơ gia sư mẫu. Đăng nhập và đặt lịch sẽ mở khi
              cơ sở dữ liệu được kết nối.
            </p>
          )}
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/nearby" element={<Directory nearby />} />
            <Route path="/nearby/location" element={<LocationPicker />} />
            <Route
              path="/account/location"
              element={
                <Gate>
                  <SavedLocation kind="home" />
                </Gate>
              }
            />
            <Route
              path="/profile/location"
              element={
                <Gate role="tutor">
                  <SavedLocation kind="teaching" />
                </Gate>
              }
            />
            <Route path="/tutors" element={<Directory />} />
            <Route
              path="/favorites"
              element={
                <Gate role="student">
                  <Directory saved />
                </Gate>
              }
            />
            <Route path="/tutors/:id" element={<TutorProfile />} />
            <Route
              path="/tutors/:id/book"
              element={
                <Gate role="student">
                  <Book />
                </Gate>
              }
            />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Codes key="register" />} />
            <Route path="/reset" element={<Codes key="reset" reset />} />
            <Route
              path="/bookings"
              element={
                <Gate>
                  <Schedule />
                </Gate>
              }
            />
            <Route
              path="/bookings/:id"
              element={
                <Gate>
                  <BookingDetail />
                </Gate>
              }
            />
            <Route
              path="/messages"
              element={
                <Gate>
                  <Threads />
                </Gate>
              }
            />
            <Route
              path="/messages/:id"
              element={
                <Gate>
                  <Thread />
                </Gate>
              }
            />
            <Route
              path="/account"
              element={
                <Gate>
                  <Account />
                </Gate>
              }
            />
            <Route
              path="/password"
              element={
                <Gate>
                  <Password />
                </Gate>
              }
            />
            <Route
              path="/profile"
              element={
                <Gate role="tutor">
                  <EditProfile />
                </Gate>
              }
            />
            <Route
              path="/availability"
              element={
                <Gate role="tutor">
                  <Availability />
                </Gate>
              }
            />
            <Route
              path="/verification"
              element={
                <Gate role="tutor">
                  <Verification />
                </Gate>
              }
            />
            <Route path="/support" element={<Support />} />
            <Route
              path="/terms"
              element={
                <section className="panel narrow">
                  <Heading title="Điều khoản sử dụng" />
                  <p>
                    Học viên gửi yêu cầu học và cung cấp thông tin liên hệ cho
                    gia sư đã chọn. Gia sư xác nhận hoặc từ chối từng yêu cầu.
                  </p>
                  <p>
                    Hai bên có thể xem lịch và trao đổi về buổi học trong tài
                    khoản của mình.
                  </p>
                  <Link to="/support">Liên hệ hỗ trợ</Link>
                </section>
              }
            />
            <Route
              path="*"
              element={
                <Empty>
                  Không tìm thấy trang. <Link to="/">Về trang chủ</Link>
                </Empty>
              }
            />
          </Routes>
        </main>
        {!authPage && (
          <nav className="bottom-nav" aria-label="Điều hướng di động">
            {tabs.map(([to, label, icon]) => {
              const selected = activeTab === to;
              const search = icon === "search";
              const variant =
                icon === "home"
                  ? selected
                    ? "home"
                    : "home-outline"
                  : selected
                    ? icon + "-filled"
                    : icon;
              return (
                <Link
                  to={to}
                  key={to}
                  className={search ? "search-tab" : undefined}
                  aria-current={selected ? "page" : undefined}
                >
                  {search ? (
                    <span className="search-disc">
                      <img src="/assets/search.svg" alt="" />
                    </span>
                  ) : (
                    <span
                      className="bottom-nav-icon"
                      aria-hidden="true"
                      style={{ maskImage: "url(/assets/" + variant + ".svg)" }}
                    />
                  )}
                  {label}
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </Auth.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
