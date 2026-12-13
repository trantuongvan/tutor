import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { LocateFixed, MapPin, Search } from "lucide-react";
import {
  api,
  Feedback,
  Heading,
  Load,
  useAction,
  useAuth,
  useData,
} from "../lib";
import type { User } from "../lib";
import { currentPlace, fold, mapPlace, places, pointParams } from "./locations";
import type { Place } from "./locations";
import { StreetMap } from "./StreetMap";

export function SavedLocation({ kind }: { kind: "home" | "teaching" }) {
  const q = useData<{ point: Place | null }>("/map-points/" + kind);
  return q.data ? (
    <LocationPicker key={kind} kind={kind} initial={q.data.point} />
  ) : (
    <Load {...q} />
  );
}
export function LocationPicker({
  kind = "search",
  initial,
}: {
  kind?: "search" | "home" | "teaching";
  initial?: Place | null;
}) {
  const [params] = useSearchParams(),
    nav = useNavigate(),
    a = useAction(),
    { setUser } = useAuth();
  const [point, setPoint] = useState<Place | null>(
      () => initial ?? mapPlace(params),
    ),
    [query, setQuery] = useState(""),
    [label, setLabel] = useState(initial?.label || "");
  const [streets, setStreets] = useState<Place[]>([]);
  useEffect(() => {
    let live = true;
    fetch("/maps/places.json")
      .then((r) => r.json())
      .then((data: Place[]) => {
        if (live) setStreets(data);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const choices = query.trim()
    ? [...places, ...streets]
        .filter((p) => fold(p.label).includes(fold(query.trim())))
        .slice(0, 6)
    : places;
  function choose(p: Place) {
    setPoint(p);
    setLabel(
      p.label === "Điểm đã chọn" || p.label === "Vị trí hiện tại"
        ? ""
        : p.label,
    );
  }
  const back =
    kind === "teaching" ? "/profile" : kind === "home" ? "/account" : "/nearby";
  async function confirm() {
    if (!point) return;
    const selected = { ...point, label: label.trim() || point.label };
    if (kind === "search") {
      const next = new URLSearchParams(params);
      Object.entries(pointParams(selected)).forEach(([k, v]) => next.set(k, v));
      nav("/nearby?" + next.toString());
      return;
    }
    await api("/map-points/" + kind, "PUT", selected);
    if (kind === "home") setUser((await api<{ user: User }>("/session")).user);
    nav(back, { replace: true });
  }
  return (
    <>
      <Heading
        title={
          kind === "teaching"
            ? "Xác nhận vị trí dạy"
            : "Chọn địa chỉ trên bản đồ"
        }
        back={back}
      />
      <div className="location-picker">
        <div className="picker-map">
          <StreetMap center={point} onPick={choose} />
          <button
            className="map-gps"
            type="button"
            onClick={() => void a.act(async () => choose(await currentPlace()))}
            disabled={a.busy}
          >
            <LocateFixed size={18} />
            Bật GPS
          </button>
        </div>
        <section className="panel">
          <label className="search-box">
            <Search size={18} />
            <input
              aria-label="Tìm địa chỉ hoặc đường phố"
              placeholder="Nhập địa chỉ tìm kiếm…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="place-options">
            {choices.map((p) => (
              <button key={p.label} type="button" onClick={() => choose(p)}>
                <MapPin size={15} />
                {p.label}
              </button>
            ))}
          </div>
          {!choices.length && (
            <p>
              Chưa tìm thấy địa chỉ trong danh mục local. Chạm bản đồ để đặt
              ghim.
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void a.act(confirm);
            }}
          >
            <label>
              {kind === "teaching"
                ? "Địa chỉ dạy công khai"
                : "Địa chỉ đã chọn"}
              <input
                value={label}
                maxLength={kind === "teaching" ? 100 : 200}
                required={kind !== "search"}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Nhập tên đường, số nhà hoặc khu vực"
              />
            </label>
            {point ? (
              <p>
                {point.lat.toFixed(5)}, {point.lon.toFixed(5)}
              </p>
            ) : (
              <p>Chọn gợi ý, bật GPS hoặc chạm bản đồ để đặt ghim.</p>
            )}
            <button className="btn" disabled={!point || a.busy}>
              {kind === "teaching" ? "Xác nhận vị trí dạy" : "Xác nhận địa chỉ"}
            </button>
            <Link to={back}>Quay lại</Link>
          </form>
          <Feedback {...a} />
        </section>
      </div>
    </>
  );
}
