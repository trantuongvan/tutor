import type { Tutor } from "../lib";

export type Point = { lat: number; lon: number };
export type Place = Point & { label: string };
export const places: Place[] = [
  { label: "Cầu Giấy, Hà Nội", lat: 21.036, lon: 105.79 },
  { label: "Đống Đa, Hà Nội", lat: 21.018, lon: 105.83 },
  { label: "Hồ Hoàn Kiếm, Hà Nội", lat: 21.0287, lon: 105.8523 },
  { label: "Chợ Bến Thành, TP. Hồ Chí Minh", lat: 10.7725, lon: 106.698 },
];
export const fold = (s: string) =>
  s
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
export function teachingPoint(t: Tutor): Point | undefined {
  if (t.lat != null && t.lon != null) return { lat: t.lat, lon: t.lon };
  return places.find((place) => fold(t.area).includes(fold(place.label)));
}
export function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const value =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) *
      Math.cos(b.lat * rad) *
      Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(value)));
}
export function currentPlace(): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(
        new Error("Trình duyệt chưa hỗ trợ GPS. Hãy chọn điểm trên bản đồ."),
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          lat: coords.latitude,
          lon: coords.longitude,
          label: "Vị trí hiện tại",
        }),
      () =>
        reject(
          new Error(
            "Chưa lấy được GPS. Bạn có thể chọn trực tiếp trên bản đồ.",
          ),
        ),
      { timeout: 8000 },
    );
  });
}
export function mapPlace(params: URLSearchParams): Place | null {
  const lat = Number(params.get("lat")),
    lon = Number(params.get("lon"));
  if (
    !params.get("lat") ||
    !params.get("lon") ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    Math.abs(lat) > 90 ||
    Math.abs(lon) > 180
  )
    return null;
  return { lat, lon, label: params.get("place") || "Điểm đã chọn" };
}
export function pointParams(p: Place) {
  return { lat: p.lat.toFixed(6), lon: p.lon.toFixed(6), place: p.label };
}
