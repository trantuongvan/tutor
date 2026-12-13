import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Tutor } from "../lib";
import { places, teachingPoint } from "./locations";
import type { Place, Point } from "./locations";

const cityMaps = [
  {
    file: "hanoi",
    bounds: L.latLngBounds(
      [20.92039691397188, 105.6884765625],
      [21.084500083517344, 105.908203125],
    ),
  },
  {
    file: "saigon",
    bounds: L.latLngBounds(
      [10.660607953624764, 106.5673828125],
      [10.83330598364249, 106.787109375],
    ),
  },
];
const none: Tutor[] = [];
const blankTile = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
type Props = {
  center?: Place | null;
  radius?: number;
  tutors?: Tutor[];
  onPick?: (point: Place) => void;
};
export function StreetMap({ center, radius, tutors = none, onPick }: Props) {
  const holder = useRef<HTMLDivElement>(null),
    instance = useRef<L.Map | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const [tileError, setTileError] = useState(false);
  useEffect(() => {
    if (!holder.current) return;
    const map = L.map(holder.current, {
      preferCanvas: true,
      zoomControl: false,
      scrollWheelZoom: false,
      minZoom: 3,
      maxZoom: 19,
    }).setView([places[0].lat, places[0].lon], 13);
    instance.current = map;
    L.control
      .zoom({
        position: "bottomleft",
        zoomInTitle: "Phóng to",
        zoomOutTitle: "Thu nhỏ",
      })
      .addTo(map);
    map.attributionControl.setPrefix(false);
    map.attributionControl.addAttribution(
      '<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
    );
    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      { maxZoom: 19, errorTileUrl: blankTile },
    );
    tiles.on("tileerror", () => setTileError(true));
    const cityPane = map.createPane("cityBasemap");
    cityPane.style.zIndex = "210";
    cityPane.style.pointerEvents = "none";
    const cities = cityMaps.map((c) => ({
      bounds: c.bounds,
      image: L.imageOverlay("/maps/" + c.file + ".webp", c.bounds, {
        pane: "cityBasemap",
        alt:
          "Bản đồ đường phố " +
          (c.file === "hanoi" ? "Hà Nội" : "TP. Hồ Chí Minh"),
      }),
    }));
    function showBasemap() {
      const viewport = map.getBounds();
      for (const city of cities) {
        if (viewport.intersects(city.bounds)) city.image.addTo(map);
        else city.image.remove();
      }
      if (cities.some((c) => c.bounds.contains(viewport))) {
        tiles.remove();
        setTileError(false);
      } else tiles.addTo(map);
    }
    map.on("moveend resize", showBasemap);
    showBasemap();
    map.on("click", (e: L.LeafletMouseEvent) =>
      pick.current?.({
        lat: e.latlng.lat,
        lon: e.latlng.wrap().lng,
        label: "Điểm đã chọn",
      }),
    );
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(holder.current);
    return () => {
      resize.disconnect();
      map.remove();
      instance.current = null;
    };
  }, []);
  const lat = center?.lat,
    lon = center?.lon;
  useEffect(() => {
    const map = instance.current;
    if (!map) return;
    if (lat == null || lon == null) {
      map.setView([places[0].lat, places[0].lon], 13);
      return;
    }
    map.setView(
      [lat, lon],
      radius
        ? Math.max(10, Math.min(15, 15 - Math.round(Math.log2(radius))))
        : 15,
    );
  }, [lat, lon, radius]);
  useEffect(() => {
    const map = instance.current;
    if (!map) return;
    const layer = L.layerGroup().addTo(map);
    if (center) {
      if (radius)
        L.circle([center.lat, center.lon], {
          radius: radius * 1000,
          color: "#00876d",
          dashArray: "5 5",
          weight: 2,
          fillOpacity: 0.055,
          interactive: false,
        }).addTo(layer);
      L.circleMarker([center.lat, center.lon], {
        radius: 8,
        weight: 3,
        color: "white",
        fillColor: "#2563eb",
        fillOpacity: 1,
        interactive: false,
      }).addTo(layer);
    }
    const groups = new Map<string, { point: Point; tutors: Tutor[] }>();
    for (const t of tutors) {
      const point = teachingPoint(t);
      if (!point) continue;
      const k = point.lat + "," + point.lon;
      const group = groups.get(k) ?? { point, tutors: [] };
      group.tutors.push(t);
      groups.set(k, group);
    }
    for (const group of groups.values()) {
      const content = document.createElement("div");
      content.className = "map-popup";
      const title = document.createElement("strong");
      title.textContent = group.tutors[0].area;
      content.append(title);
      for (const t of group.tutors) {
        const link = document.createElement("a");
        link.href = "/tutors/" + t.user_id;
        link.textContent = t.name + " · " + t.subject;
        content.append(link);
      }
      const marker = L.marker([group.point.lat, group.point.lon], {
        icon: L.divIcon({
          className: "map-tutor-pin",
          html: "<span>" + group.tutors.length + "</span>",
          iconSize: [34, 37],
          iconAnchor: [17, 37],
          popupAnchor: [0, -34],
        }),
        title: "Gia sư · " + group.tutors.map((t) => t.name).join(", "),
        alt: "Mở nhóm gia sư",
      }).addTo(layer);
      marker.bindPopup(content);
    }
    return () => {
      layer.remove();
    };
  }, [center, radius, tutors]);
  return (
    <div className="street-map">
      <div
        ref={holder}
        className="map-canvas"
        role="region"
        aria-label="Bản đồ đường phố"
      />
      {tileError && (
        <small className="map-warning" role="status">
          Chưa tải được một phần bản đồ trực tuyến. Bản đồ khu vực mẫu Hà Nội và
          TP. Hồ Chí Minh có sẵn trên máy.
        </small>
      )}
    </div>
  );
}
