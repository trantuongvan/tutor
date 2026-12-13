import { Link } from "react-router-dom";
import { LocateFixed, MapPin, Search } from "lucide-react";
import { Feedback, useAction, useAuth, useData } from "./lib";
import type { Tutor } from "./lib";
import { currentPlace, places } from "./map/locations";
import type { Place } from "./map/locations";
import { StreetMap } from "./map/StreetMap";

function SavedOrigin({ choose }: { choose: (p: Place) => void }) {
  const { data } = useData<{ point: Place | null }>("/map-points/home");
  return data?.point ? (
    <button
      type="button"
      onClick={() => {
        if (data.point) choose(data.point);
      }}
    >
      Dùng địa chỉ đã lưu
    </button>
  ) : null;
}

type Props = {
  tutors: Tutor[];
  center: Place | null;
  radius: number;
  params: URLSearchParams;
  onPoint: (p: Place | null) => void;
  onRadius: (km: string) => void;
  onQuery: (s: string) => void;
};
export function Nearby({
  tutors,
  center,
  radius,
  params,
  onPoint,
  onRadius,
  onQuery,
}: Props) {
  const a = useAction(),
    { user } = useAuth();
  return (
    <section className="search-map" aria-label="Tìm gia sư trên bản đồ">
      <StreetMap
        center={center}
        radius={center ? radius : undefined}
        tutors={tutors}
        onPick={onPoint}
      />
      <label className="map-search search-box">
        <Search size={18} />
        <input
          aria-label="Tìm theo tên hoặc môn học"
          value={params.get("q") || ""}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Tìm gia sư theo tên, môn học…"
        />
      </label>
      <button
        className="map-gps"
        type="button"
        disabled={a.busy}
        onClick={() => void a.act(async () => onPoint(await currentPlace()))}
      >
        <LocateFixed size={18} />
        Bật GPS
      </button>
      <div className="map-sheet">
        <Link
          className="map-address"
          to={"/nearby/location?" + params.toString()}
        >
          <MapPin size={18} />
          {center?.label || "Chọn địa chỉ tìm kiếm"}
          <span>Đổi vị trí</span>
        </Link>
        <div className="map-controls">
          <label>
            Khu vực
            <select
              value={center?.label || ""}
              onChange={(e) =>
                onPoint(places.find((p) => p.label === e.target.value) || null)
              }
            >
              <option value="">Tất cả khu vực</option>
              {center && !places.some((p) => p.label === center.label) && (
                <option>{center.label}</option>
              )}
              {places.map((p) => (
                <option key={p.label}>{p.label}</option>
              ))}
            </select>
          </label>
          <label>
            Bán kính
            <select
              value={radius}
              disabled={!center}
              onChange={(e) => onRadius(e.target.value)}
            >
              {[2, 5, 10, 20].map((n) => (
                <option key={n} value={n}>
                  {n} km
                </option>
              ))}
            </select>
          </label>
          {user && <SavedOrigin choose={onPoint} />}
        </div>
        <Feedback {...a} />
      </div>
    </section>
  );
}
