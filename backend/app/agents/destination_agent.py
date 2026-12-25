import asyncio
import logging
import math
import random
import re
import httpx
from typing import Dict, Any, Optional, Callable, Awaitable, Tuple, List
from app.agents.base_agent import BaseAgent
from app.schemas.travel import TravelRequest
from app.services.llm_factory import llm_provider
from app.services.destination_knowledge import AUTHENTIC_DESTINATIONS, _normalize_country_name

logger = logging.getLogger("destination_agent")

HTTP_HEADERS = {
    "User-Agent": "AITravelPlanner/2.0 (travel-planner-demo)",
    "Accept": "application/json",
}

POPULATED_FEATURE_CODES = {
    "PPLC", "PPLA", "PPLA2", "PPLA3", "PPLA4", "PPL", "PPLS", "PPLX",
    "ADM1", "ADM2", "ADM3", "ISL", "VAL"
}

CITY_QUERY_ALIASES: Dict[str, str] = {
    "mysore": "Mysuru",
    "bangalore": "Bengaluru",
    "bengalooru": "Bengaluru",
    "bombay": "Mumbai",
    "madras": "Chennai",
    "calcutta": "Kolkata",
    "poona": "Pune",
    "trivandrum": "Thiruvananthapuram",
    "cochin": "Kochi",
    "benares": "Varanasi",
    "banaras": "Varanasi",
    "kashi": "Varanasi",
    "baroda": "Vadodara",
    "mangalore": "Mangaluru",
    "calicut": "Kozhikode",
    "pondicherry": "Puducherry",
    "allahabad": "Prayagraj",
    "gurgaon": "Gurugram",
    "ooty": "Udhagamandalam",
    "coorg": "Kodagu",
    "alleppey": "Alappuzha",
    "simla": "Shimla",
    "panjim": "Panaji",
    "kanyakumari": "Kanniyakumari",
    "vizag": "Visakhapatnam",
    "gauhati": "Guwahati",
    "tanjore": "Thanjavur",
    "trichy": "Tiruchirappalli",
    "belgaum": "Belagavi",
    "chikmagalur": "Chikkamagaluru",
    "hospet": "Hosapete",
    "hubli": "Hubballi",
    "shimoga": "Shivamogga",
    "tumkur": "Tumakuru",
    "quilon": "Kollam",
    "trichur": "Thrissur",
    "cannanore": "Kannur",
    "palghat": "Palakkad",
}

GLOBAL_CITY_COORDINATES: Dict[str, Tuple[float, float]] = {
    "istanbul": (41.0082, 28.9784),
    "turkey": (41.0082, 28.9784),
    "tokyo": (35.6812, 139.7671),
    "japan": (35.6812, 139.7671),
    "kyoto": (35.0116, 135.7681),
    "osaka": (34.6937, 135.5023),
    "fukuoka": (33.5902, 130.4017),
    "paris": (48.8566, 2.3522),
    "france": (48.8566, 2.3522),
    "rome": (41.9028, 12.4964),
    "italy": (41.9028, 12.4964),
    "amalfi coast": (40.6340, 14.6027),
    "bali": (-8.4095, 115.1889),
    "indonesia": (-8.4095, 115.1889),
    "london": (51.5074, -0.1278),
    "united kingdom": (51.5074, -0.1278),
    "uk": (51.5074, -0.1278),
    "new york": (40.7128, -74.0060),
    "usa": (40.7128, -74.0060),
    "barcelona": (41.3851, 2.1734),
    "spain": (41.3851, 2.1734),
    "dubai": (25.2048, 55.2708),
    "uae": (25.2048, 55.2708),
    "singapore": (1.3521, 103.8198),
    "sydney": (-33.8688, 151.2093),
    "melbourne": (-37.8136, 144.9631),
    "bangkok": (13.7563, 100.5018),
    "amsterdam": (52.3676, 4.9041),
    "santorini": (36.3932, 25.4615),
    "cairo": (30.0444, 31.2357),
    "egypt": (30.0444, 31.2357),
    "berlin": (52.5200, 13.4050),
    "munich": (48.1351, 11.5820),
    "vienna": (48.2082, 16.3738),
    "prague": (50.0755, 14.4378),
    "athens": (37.9838, 23.7275),
    "lisbon": (38.7223, -9.1393),
    "seoul": (37.5665, 126.9780),
    "ghent": (51.0543, 3.7174),
    "brussels": (50.8503, 4.3517),
    "zurich": (47.3769, 8.5417),
    "bangalore": (12.9716, 77.5946),
    "bengaluru": (12.9716, 77.5946),
    "mysuru": (12.2958, 76.6394),
    "mysore": (12.2958, 76.6394),
    "ramanagara": (12.7150, 77.2810),
    "deoband": (29.6958, 77.6808),
    "channapatna": (12.6518, 77.2067),
    "delhi": (28.6139, 77.2090),
    "new delhi": (28.6139, 77.2090),
    "mumbai": (19.0760, 72.8777),
    "hyderabad": (17.3850, 78.4867),
    "chennai": (13.0827, 80.2707),
    "kolkata": (22.5726, 88.3639),
    "pune": (18.5204, 73.8567),
    "jaipur": (26.9124, 75.7873),
    "kochi": (9.9312, 76.2673),
    "goa": (15.2993, 74.1240),
    "panaji": (15.4909, 73.8278),
    "coorg": (12.3375, 75.8069),
    "kodagu": (12.3375, 75.8069),
    "madikeri": (12.4244, 75.7382),
    "wayanad": (11.6854, 76.1320),
    "munnar": (10.0889, 77.0595),
    "ooty": (11.4102, 76.6950),
    "udhagamandalam": (11.4102, 76.6950),
    "kodaikanal": (10.2381, 77.4892),
    "ladakh": (34.1526, 77.5771),
    "leh": (34.1526, 77.5771),
    "srinagar": (34.0837, 74.7973),
    "manali": (32.2432, 77.1892),
    "shimla": (31.1048, 77.1734),
    "spiti valley": (32.2461, 78.0349),
    "spiti": (32.2461, 78.0349),
    "rishikesh": (30.0869, 78.2676),
    "haridwar": (29.9457, 78.1642),
    "varanasi": (25.3176, 82.9739),
    "ayodhya": (26.7922, 82.1998),
    "agra": (27.1767, 78.0081),
    "lucknow": (26.8467, 80.9462),
    "udaipur": (24.5854, 73.7125),
    "jodhpur": (26.2389, 73.0243),
    "jaisalmer": (26.9157, 70.9083),
    "amritsar": (31.6340, 74.8723),
    "chandigarh": (30.7333, 76.7794),
    "darjeeling": (27.0410, 88.2663),
    "gangtok": (27.3314, 88.6138),
    "sikkim": (27.3314, 88.6138),
    "shillong": (25.5788, 91.8933),
    "mawlynnong": (25.2020, 91.9160),
    "guwahati": (26.1445, 91.7362),
    "tawang": (27.5860, 91.8590),
    "port blair": (11.6234, 92.7265),
    "andaman": (11.6234, 92.7265),
    "lakshadweep": (10.5667, 72.6417),
    "hampi": (15.3350, 76.4600),
    "gokarna": (14.5479, 74.3188),
    "udupi": (13.3409, 74.7421),
    "mangaluru": (12.9141, 74.8560),
    "chikkamagaluru": (13.3161, 75.7720),
    "puducherry": (11.9416, 79.8083),
    "madurai": (9.9252, 78.1198),
    "rameswaram": (9.2876, 79.3129),
    "kanniyakumari": (8.0883, 77.5385),
    "alappuzha": (9.4981, 76.3388),
    "thiruvananthapuram": (8.5241, 76.9366),
    "varkala": (8.7379, 76.7163),
    "puri": (19.8135, 85.8312),
    "bhubaneswar": (20.2961, 85.8245),
    "konark": (19.8876, 86.0945),
    "ahmedabad": (23.0225, 72.5714),
    "bhuj": (23.2419, 69.6669),
    "shirdi": (19.7645, 74.4762),
    "aurangabad": (19.8762, 75.3433),
    "lonavala": (18.7557, 73.4091),
    "visakhapatnam": (17.6868, 83.2185),
    "tirupati": (13.6288, 79.4192),
    "bhopal": (23.2599, 77.4126),
    "indore": (22.7196, 75.8577),
    "khajuraho": (24.8318, 79.9199),
    "bodh gaya": (24.6961, 84.9913),
    "patna": (25.5941, 85.1376),
    "ranchi": (23.3441, 85.3096),
    "raipur": (21.2514, 81.6296),
    "dehradun": (30.3165, 78.0322),
    "nainital": (29.3919, 79.4542),
    "mussoorie": (30.4598, 78.0644),
    "toronto": (43.6532, -79.3832),
    "ankara": (39.9334, 32.8597),
    "antalya": (36.8969, 30.7133)
}

CATALOG_TIMEZONES: Dict[str, str] = {
    "istanbul": "Europe/Istanbul",
    "tokyo": "Asia/Tokyo",
    "paris": "Europe/Paris"
}

def extract_short_city(destination: str) -> str:
    raw = (destination or "").strip()
    if not raw:
        return "Destination"
    city_part = raw.split(",")[0].strip()
    return city_part.title() if city_part == city_part.lower() else city_part

def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lng / 2) ** 2
    )
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))

def is_valid_coord_pair(lat: Any, lng: Any) -> bool:
    try:
        if isinstance(lat, bool) or isinstance(lng, bool) or lat is None or lng is None:
            return False
        lat_f = float(lat)
        lng_f = float(lng)
        if not (math.isfinite(lat_f) and math.isfinite(lng_f)):
            return False
        if (lat_f == 0.0 and lng_f == 0.0) or abs(lat_f) > 90.0 or abs(lng_f) > 180.0:
            return False
        return True
    except (TypeError, ValueError):
        return False

def lookup_global_city_coords(destination: str) -> Optional[Tuple[float, float]]:
    d_clean = (destination or "").strip().lower()
    if not d_clean:
        return None
    parts = [p.strip() for p in d_clean.split(",") if p.strip()]
    for segment in (parts[:1] + [d_clean]):
        for key, coords in GLOBAL_CITY_COORDINATES.items():
            if re.search(rf"(?<!\w){re.escape(key)}(?!\w)", segment):
                return coords
    return None

def get_city_lat_lng(destination: str) -> Optional[Tuple[float, float]]:
    return lookup_global_city_coords(destination)

def get_jittered_coords(base_lat: Optional[float], base_lng: Optional[float], offset_range: float = 0.012) -> Tuple[Optional[float], Optional[float]]:
    if not is_valid_coord_pair(base_lat, base_lng):
        return (None, None)
    lat = float(base_lat) + random.uniform(-offset_range, offset_range)
    lng = float(base_lng) + random.uniform(-offset_range, offset_range)
    return (round(lat, 5), round(lng, 5))

def sanitize_coords(lat: Any, lng: Any, base_lat: Optional[float], base_lng: Optional[float]) -> Tuple[Optional[float], Optional[float]]:
    """Validates numeric finite coordinates, rejecting NaN, None, strings, [0, 0], or out-of-range values."""
    if is_valid_coord_pair(lat, lng):
        return (round(float(lat), 5), round(float(lng), 5))
    return get_jittered_coords(base_lat, base_lng)

def _pick_best_geocoding_match(results: List[Dict[str, Any]], query: str) -> Optional[Dict[str, Any]]:
    populated = [
        item for item in (results or [])
        if str(item.get("feature_code") or "").upper() in POPULATED_FEATURE_CODES
        and not re.search(r"\b(airport|airfield|heliport|tolgate|toll gate|station)\b", str(item.get("name", "")), re.I)
    ]
    pool = populated or []
    if not pool:
        return None
    parts = [p.strip().lower() for p in query.split(",") if p.strip()]
    hints = parts[1:] if len(parts) > 1 else []
    city_q = parts[0] if parts else query.lower()
    alias_q = CITY_QUERY_ALIASES.get(city_q, city_q).lower()
    prefers_india = (not hints) and (_normalize_country_name(None, query) == "india")

    def _score(item: Dict[str, Any]) -> Tuple[int, int, float, int]:
        name_l = str(item.get("name", "")).lower()
        country_l = str(item.get("country", "")).lower()
        hay = f"{item.get('name', '')} {item.get('admin1', '')} {country_l}".lower()
        hint_hits = sum(1 for h in hints if h in hay)
        india_bonus = 1 if (prefers_india and country_l == "india") else 0
        pop = int(item.get("population") or 0)
        is_alias_exact = 1 if (alias_q != city_q and name_l == alias_q) else 0
        is_meaningful_exact = 1 if (name_l == city_q and (pop >= 10000 or len(city_q) >= 6)) else 0
        is_prefix = 1 if (name_l.startswith(city_q) or name_l.startswith(alias_q)) else 0
        tier_score = (is_alias_exact * 2) + (is_meaningful_exact * 2) + is_prefix
        return (hint_hits, india_bonus, tier_score, pop)

    return max(pool, key=_score)

async def geocode_place_online(query: str) -> Optional[Dict[str, Any]]:
    """Resolves any free-text city/state/town globally via Open-Meteo, Photon, and Nominatim."""
    q_clean = (query or "").strip()
    if len(q_clean) < 2:
        return None

    async with httpx.AsyncClient(timeout=4.5, headers=HTTP_HEADERS) as client:
        city_only = q_clean.split(",")[0].strip()
        aliased_city = CITY_QUERY_ALIASES.get(city_only.lower(), city_only)
        prefers_india = ("," not in q_clean) and (_normalize_country_name(None, q_clean) == "india")
        candidates_to_try = []
        for c in [aliased_city, q_clean, city_only]:
            if c and c not in candidates_to_try:
                candidates_to_try.append(c)

        best_om = None
        for candidate_q in candidates_to_try:
            try:
                resp = await client.get(
                    "https://geocoding-api.open-meteo.com/v1/search",
                    params={"name": candidate_q, "count": 20, "language": "en", "format": "json"}
                )
                if resp.status_code == 200 and "json" in resp.headers.get("content-type", ""):
                    results = resp.json().get("results") or []
                    picked = _pick_best_geocoding_match(results, q_clean)
                    if picked and is_valid_coord_pair(picked.get("latitude"), picked.get("longitude")):
                        if "," in q_clean:
                            hints = [p.strip().lower() for p in q_clean.split(",")[1:] if p.strip()]
                            hay = f"{picked.get('admin1', '')} {picked.get('country', '')}".lower()
                            if hints and not any(h in hay for h in hints):
                                picked = None
                        if picked:
                            best_om = {
                                "name": picked.get("name"),
                                "lat": round(float(picked["latitude"]), 5),
                                "lng": round(float(picked["longitude"]), 5),
                                "country": picked.get("country"),
                                "timezone": picked.get("timezone"),
                                "population": int(picked.get("population") or 0),
                                "source": "open_meteo_geocoding"
                            }
                            # If known Indian place matched another country (e.g. Goa, Philippines), keep searching India-first providers
                            country_ok = (not prefers_india) or (str(best_om.get("country") or "").lower() == "india")
                            best_name_l = str(best_om["name"] or "").lower()
                            if country_ok and (
                                best_om["population"] >= 50000
                                or (best_om["population"] >= 15000 and best_name_l in {aliased_city.lower(), city_only.lower()})
                            ):
                                return {k: v for k, v in best_om.items() if k != "population"}
            except Exception as e:
                logger.debug(f"Open-Meteo geocoding failed for '{candidate_q}': {e}")

        # Fallback: Photon Geocoding (cities, states, districts, towns, villages, islands, localities)
        allowed_photon_types = {
            "city", "town", "village", "municipality", "district", "county",
            "state", "region", "province", "locality", "suburb", "hamlet",
            "quarter", "borough", "island", "valley"
        }
        excluded_osm_keys = {
            "aeroway", "tourism", "amenity", "railway", "historic",
            "leisure", "natural", "shop", "highway", "building", "office"
        }
        photon_queries = [f"{aliased_city}, India", q_clean] if prefers_india else [q_clean, aliased_city]
        photon_candidates = []
        for pq in photon_queries:
            try:
                resp = await client.get(
                    "https://photon.komoot.io/api/",
                    params={"q": pq, "limit": 12, "lang": "en"}
                )
                if resp.status_code == 200 and "json" in resp.headers.get("content-type", ""):
                    features = resp.json().get("features") or []
                    for feat in features:
                        coords = (feat.get("geometry") or {}).get("coordinates") or []
                        props = feat.get("properties") or {}
                        p_type = str(props.get("type") or props.get("osm_value") or "").lower()
                        osm_key = str(props.get("osm_key") or "").lower()
                        name_str = str(props.get("name") or "")
                        if p_type not in allowed_photon_types or osm_key in excluded_osm_keys:
                            continue
                        if re.search(r"\b(airport|airfield|helipad|heliport|tolgate|toll gate|station|terminal)\b", name_str, re.I):
                            continue
                        if len(coords) >= 2 and is_valid_coord_pair(coords[1], coords[0]):
                            if "," in q_clean:
                                hints = [p.strip().lower() for p in q_clean.split(",")[1:] if p.strip()]
                                hay = f"{props.get('state', '')} {props.get('county', '')} {props.get('country', '')}".lower()
                                if hints and not any(h in hay for h in hints):
                                    continue
                            is_exact = 1 if name_str.lower() in {city_only.lower(), aliased_city.lower()} else 0
                            is_admin_or_city = 1 if p_type in {"city", "state", "region", "town", "county", "district"} else 0
                            is_india_match = 1 if str(props.get("country") or "").lower() == "india" else 0
                            if prefers_india and not is_india_match:
                                continue
                            photon_candidates.append((
                                (is_india_match if prefers_india else 0, is_exact, is_admin_or_city),
                                {
                                    "name": name_str,
                                    "lat": round(float(coords[1]), 5),
                                    "lng": round(float(coords[0]), 5),
                                    "country": props.get("country"),
                                    "timezone": None,
                                    "source": "photon_geocoding"
                                }
                            ))
            except Exception as e:
                logger.debug(f"Photon geocoding failed for '{pq}': {e}")

        if photon_candidates:
            photon_candidates.sort(key=lambda pair: pair[0], reverse=True)
            top_score, top_photon = photon_candidates[0]
            best_om_country_ok = best_om and ((not prefers_india) or str(best_om.get("country") or "").lower() == "india")
            if best_om_country_ok and top_score[1] == 0 and best_om["population"] > 0:
                return {k: v for k, v in best_om.items() if k != "population"}
            return top_photon

        if best_om and ((not prefers_india) or str(best_om.get("country") or "").lower() == "india"):
            return {k: v for k, v in best_om.items() if k != "population"}

        # 3rd fallback: OSM Nominatim for pan-India & global towns/states/villages
        try:
            nom_q = f"{aliased_city}, India" if prefers_india else (aliased_city if "," not in q_clean else q_clean)
            resp = await client.get(
                "https://nominatim.openstreetmap.org/search",
                params={"q": nom_q, "format": "jsonv2", "addressdetails": 1, "limit": 6, "accept-language": "en"}
            )
            if resp.status_code == 200 and "json" in resp.headers.get("content-type", ""):
                for item in (resp.json() or []):
                    cls = str(item.get("class") or "").lower()
                    t = str(item.get("type") or item.get("addresstype") or "").lower()
                    if cls not in {"place", "boundary"} and t not in allowed_photon_types:
                        continue
                    if is_valid_coord_pair(item.get("lat"), item.get("lon")):
                        addr = item.get("address") or {}
                        return {
                            "name": item.get("name") or city_only,
                            "lat": round(float(item["lat"]), 5),
                            "lng": round(float(item["lon"]), 5),
                            "country": addr.get("country"),
                            "timezone": None,
                            "source": "nominatim_geocoding"
                        }
        except Exception as e:
            logger.debug(f"Nominatim geocoding failed for '{q_clean}': {e}")

    return None

async def resolve_destination_geo(request: TravelRequest) -> Dict[str, Any]:
    """
    Resolves accurate coordinates, country, and timezone for the request.
    """
    dest_lower = (request.destination or "").lower()
    matched_key = None
    for key in AUTHENTIC_DESTINATIONS:
        if re.search(rf"(?<!\w){re.escape(key)}(?!\w)", dest_lower):
            matched_key = key
            break

    if is_valid_coord_pair(request.destination_lat, request.destination_lng):
        return {
            "lat": round(float(request.destination_lat), 5),
            "lng": round(float(request.destination_lng), 5),
            "country": request.destination_country or (AUTHENTIC_DESTINATIONS[matched_key]["country"] if matched_key else None),
            "timezone": request.destination_timezone or (CATALOG_TIMEZONES.get(matched_key) if matched_key else None),
            "source": "selected_place",
            "matched_catalog_key": matched_key
        }

    if matched_key:
        c_lat, c_lng = AUTHENTIC_DESTINATIONS[matched_key]["center_coords"]
        return {
            "lat": c_lat,
            "lng": c_lng,
            "country": request.destination_country or AUTHENTIC_DESTINATIONS[matched_key]["country"],
            "timezone": request.destination_timezone or CATALOG_TIMEZONES.get(matched_key),
            "source": "catalog",
            "matched_catalog_key": matched_key
        }

    online = await geocode_place_online(request.destination)
    if online:
        return {
            "lat": online["lat"],
            "lng": online["lng"],
            "country": request.destination_country or online.get("country"),
            "timezone": request.destination_timezone or online.get("timezone"),
            "source": online["source"],
            "matched_catalog_key": None
        }

    fallback_coords = lookup_global_city_coords(request.destination)
    if fallback_coords:
        return {
            "lat": fallback_coords[0],
            "lng": fallback_coords[1],
            "country": request.destination_country,
            "timezone": request.destination_timezone,
            "source": "global_city_fallback",
            "matched_catalog_key": None
        }

    return {
        "lat": None,
        "lng": None,
        "country": request.destination_country,
        "timezone": request.destination_timezone,
        "source": "unresolved",
        "matched_catalog_key": None
    }

# ---------------------------------------------------------------------------
# Free Keyless Real-World POI Fetchers (Wikipedia Geosearch/Search + Photon)
# ---------------------------------------------------------------------------
_WIKI_EXCLUDE_PATTERN = re.compile(
    r"\b("
    r"railway station|junction railway|metro station|subway station|bus stand|bus station|airport|airfield|"
    r"hospital|medical college|nursing|dispensary|clinic|pharmacy|"
    r"high school|secondary school|public school|convent school|vidyalaya|polytechnic|"
    r"diocese of|archdiocese|parliament|constituency|assembly constituency|lok sabha|vidhan sabha|"
    r"municipal corporation|municipality|tehsil|taluk|district of|state of|prefecture of|monarchy in|"
    r"celebration of|tolgate|toll gate|polling station|ward in|suburb in"
    r")\b",
    flags=re.IGNORECASE,
)

_WIKI_ATTRACTION_BOOST = re.compile(
    r"\b("
    r"palace|temple|mosque|masjid|shrine|church|cathedral|fort|castle|museum|gallery|zoo|zoological|"
    r"park|garden|botanical|lake|reservoir|dam|hill|monolith|tower|monument|observatory|heritage|"
    r"seminary|darul uloom|matha|market|bazaar|square|bridge|waterfall|sanctuary|library|research institute|"
    r"island|riverfront|promenade|memorial|tombs?|mausoleum|gate|arch"
    r")\b",
    flags=re.IGNORECASE,
)

def _infer_wiki_category(title: str, desc: str, extract: str) -> str:
    txt = f"{title} {desc} {extract}".lower()
    if any(w in txt for w in ["palace", "fort", "castle", "monument", "mausoleum", "heritage"]):
        return "Historic Landmark"
    if any(w in txt for w in ["temple", "mosque", "masjid", "shrine", "church", "cathedral", "seminary", "darul uloom", "matha"]):
        return "Spiritual & Heritage"
    if any(w in txt for w in ["museum", "gallery", "observatory", "library", "research institute"]):
        return "Museum & Culture"
    if any(w in txt for w in ["zoo", "garden", "botanical", "park", "sanctuary", "waterfall"]):
        return "Gardens & Nature"
    if any(w in txt for w in ["hill", "lake", "reservoir", "dam", "monolith"]):
        return "Nature & Scenic Views"
    if any(w in txt for w in ["market", "bazaar", "mall", "square"]):
        return "Market & Local Life"
    return "Local Landmark"

def _clean_extract(extract: str, desc: str, title: str, short_city: str) -> str:
    text = re.sub(r"\s+", " ", (extract or "").strip())
    if text and len(text) >= 25:
        return text[:240].rstrip(" ,;") + ("..." if len(text) > 240 else "")
    if desc and len(desc.strip()) >= 8:
        return f"{title} — {desc.strip()} in {short_city}."
    return f"Notable local site {title} located in {short_city}."

async def fetch_wikipedia_pois(
    city_name: str,
    base_lat: float,
    base_lng: float,
    limit: int = 30
) -> List[Dict[str, Any]]:
    """
    Fetches real, verified nearby landmarks via Wikipedia Geosearch (10km) + Landmark Search (25km filter).
    Returns [] cleanly on offline/network errors without raising.
    """
    if not is_valid_coord_pair(base_lat, base_lng):
        return []

    short_city = extract_short_city(city_name)
    alias_city = CITY_QUERY_ALIASES.get(short_city.lower(), short_city)
    search_city = short_city if short_city.lower() == alias_city.lower() else f"{short_city} OR {alias_city}"
    city_lower = short_city.lower()
    alias_lower = alias_city.lower()

    async with httpx.AsyncClient(timeout=5.5, headers=HTTP_HEADERS) as client:
        geo_req = client.get(
            "https://en.wikipedia.org/w/api.php",
            params={
                "action": "query",
                "generator": "geosearch",
                "ggscoord": f"{base_lat}|{base_lng}",
                "ggsradius": 10000,
                "ggslimit": 50,
                "prop": "coordinates|extracts|description",
                "exintro": True,
                "explaintext": True,
                "exsentences": 2,
                "exlimit": 50,
                "format": "json",
            },
        )
        search_req = client.get(
            "https://en.wikipedia.org/w/api.php",
            params={
                "action": "query",
                "generator": "search",
                "gsrsearch": (
                    f"({search_city}) "
                    "(palace OR temple OR mosque OR museum OR fort OR park OR garden OR lake OR shrine OR hill OR tower OR monument OR zoo)"
                ),
                "gsrlimit": 25,
                "prop": "coordinates|extracts|description",
                "exintro": True,
                "explaintext": True,
                "exsentences": 2,
                "exlimit": 25,
                "format": "json",
            },
        )
        responses = await asyncio.gather(geo_req, search_req, return_exceptions=True)

    raw_pages: Dict[str, Dict[str, Any]] = {}
    for resp in responses:
        if isinstance(resp, Exception) or resp.status_code != 200:
            continue
        try:
            pages = (resp.json().get("query") or {}).get("pages") or {}
            for page in pages.values():
                title = str(page.get("title") or "").strip()
                if title and title.lower() not in raw_pages:
                    raw_pages[title.lower()] = page
        except Exception:
            continue

    scored_pois: List[Tuple[int, float, Dict[str, Any]]] = []
    for page in raw_pages.values():
        title = str(page.get("title") or "").strip()
        desc = str(page.get("description") or "").strip()
        extract = str(page.get("extract") or "").strip()
        coords = page.get("coordinates") or []
        if not coords:
            continue
        p_lat = coords[0].get("lat")
        p_lng = coords[0].get("lon")
        if not is_valid_coord_pair(p_lat, p_lng):
            continue

        dist_km = haversine_km(float(base_lat), float(base_lng), float(p_lat), float(p_lng))
        if dist_km > 25.0:
            continue

        t_lower = title.lower()
        d_lower = desc.lower()

        # Skip the city/town itself or nearby villages/suburbs/noise pages
        if t_lower in {city_lower, alias_lower} or t_lower.startswith("list of "):
            continue
        if re.match(r"^(city|town|village|suburb|ward|district|state|prefecture)\s+(in|of)\b", d_lower):
            continue
        if _WIKI_EXCLUDE_PATTERN.search(f"{title} {desc}"):
            continue
        # Skip unnamed rural villages with empty/village description unless it matches attraction terms
        if ("village in" in d_lower or "place in" in d_lower) and not _WIKI_ATTRACTION_BOOST.search(f"{title} {extract}"):
            continue

        score = 0
        if _WIKI_ATTRACTION_BOOST.search(title):
            score += 60
        elif _WIKI_ATTRACTION_BOOST.search(f"{desc} {extract}"):
            score += 35
        if extract:
            score += 10
        if dist_km <= 8.0:
            score += 15
        elif dist_km <= 15.0:
            score += 5

        category = _infer_wiki_category(title, desc, extract)
        summary = _clean_extract(extract, desc, title, short_city)
        poi = {
            "name": title,
            "title": title,
            "venue_name": title,
            "category": category,
            "description": summary,
            "area": short_city,
            "location": f"{title}, {short_city}",
            "search_query": f"{title}, {short_city}",
            "duration": "2 hours",
            "tips": f"Verified local landmark ({dist_km:.1f} km from {short_city} center); verify opening hours locally.",
            "lat": round(float(p_lat), 5),
            "lng": round(float(p_lng), 5),
        }
        scored_pois.append((score, -dist_km, poi))

    scored_pois.sort(key=lambda x: (x[0], x[1]), reverse=True)
    return [item[2] for item in scored_pois[:limit]]

async def fetch_photon_local_pois(
    city_name: str,
    base_lat: float,
    base_lng: float,
    kind: str,
    limit: int = 8
) -> List[Dict[str, Any]]:
    """
    Fetches real nearby restaurants or hotels via Photon, strictly bounded within 15 km.
    Returns [] cleanly if unavailable or sparse.
    """
    if not is_valid_coord_pair(base_lat, base_lng):
        return []

    short_city = extract_short_city(city_name)
    allowed_values = (
        {"restaurant", "cafe", "fast_food", "food_court", "bakery"}
        if kind == "restaurant"
        else {"hotel", "guest_house", "hostel", "motel", "resort", "apartment"}
    )
    expected_key = "amenity" if kind == "restaurant" else "tourism"

    try:
        async with httpx.AsyncClient(timeout=4.0, headers=HTTP_HEADERS) as client:
            resp = await client.get(
                "https://photon.komoot.io/api/",
                params={"q": f"{kind} {short_city}", "lat": base_lat, "lon": base_lng, "limit": 15, "lang": "en"},
            )
            if resp.status_code != 200:
                return []
            features = resp.json().get("features") or []
    except Exception:
        return []

    seen = set()
    results: List[Dict[str, Any]] = []
    for feat in features:
        props = feat.get("properties") or {}
        coords = (feat.get("geometry") or {}).get("coordinates") or []
        if len(coords) < 2 or not is_valid_coord_pair(coords[1], coords[0]):
            continue
        p_lat, p_lng = float(coords[1]), float(coords[0])
        if haversine_km(float(base_lat), float(base_lng), p_lat, p_lng) > 15.0:
            continue
        if str(props.get("osm_key") or "").lower() != expected_key:
            continue
        osm_val = str(props.get("osm_value") or "").lower()
        if osm_val not in allowed_values:
            continue

        name = str(props.get("name") or "").strip()
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())

        neighborhood = str(props.get("district") or props.get("suburb") or props.get("street") or short_city).strip()
        results.append({
            "name": name,
            "osm_value": osm_val,
            "neighborhood": neighborhood,
            "lat": round(p_lat, 5),
            "lng": round(p_lng, 5),
        })
        if len(results) >= limit:
            break

    return results

class DestinationAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            agent_id="destination_specialist",
            name="Destination & Attraction Specialist",
            role="Researches city highlights, top sights, cultural context, and landmark groupings."
        )

    async def process(self, request: TravelRequest, context: Dict[str, Any], log_cb: Optional[Callable[[str, str], Awaitable[None]]] = None) -> Dict[str, Any]:
        dest_raw = request.destination.strip()
        dest_clean = dest_raw.title() if dest_raw == dest_raw.lower() else dest_raw
        short_city = extract_short_city(dest_clean)
        resolved_geo = context.get("resolved_geo") or await resolve_destination_geo(request)
        base_lat = resolved_geo.get("lat")
        base_lng = resolved_geo.get("lng")
        base_coords = (base_lat, base_lng) if is_valid_coord_pair(base_lat, base_lng) else None
        matched_key = resolved_geo.get("matched_catalog_key")
        dest_country = resolved_geo.get("country")

        if log_cb:
            coord_msg = f"centered at ({base_lat}, {base_lng})" if base_coords else "offline coordinate lookup pending"
            await log_cb(self.agent_id, f"Analyzing destination parameters for {dest_clean} ({request.duration_days} days, {coord_msg})...")
            await asyncio.sleep(0.15)

        system_prompt = (
            "You are an expert travel researcher and destination specialist. "
            "Analyze the given destination and user preferences to produce a comprehensive overview, "
            "best time to visit, top landmarks, hidden gems, and authentic cultural context. "
            "\n"
            "Return JSON with keys: overview, best_time_to_visit, key_landmarks (list of dicts with name, category, description, area, lat, lng), hidden_gems (list)."
        )

        user_prompt = f"""
        Destination: {request.destination}
        Country: {dest_country or 'Detect from destination'}
        Geocoded Coordinates: {base_coords or 'Resolve accurately'}
        Duration: {request.duration_days} days
        Travel Style: {request.travel_style}
        Companions: {request.companions}
        Interests: {', '.join(request.interests) if request.interests else 'General highlights'}
        """

        llm_result = await llm_provider.generate_json(system_prompt, user_prompt)

        if llm_result:
            landmarks = llm_result.get("key_landmarks", [])
            for lm in landmarks:
                lat, lng = sanitize_coords(lm.get("lat"), lm.get("lng"), base_lat, base_lng)
                lm["lat"] = lat
                lm["lng"] = lng

            if log_cb:
                await log_cb(self.agent_id, f"Resolved authentic landmark clusters for {dest_clean}.")
            return {
                "overview": llm_result.get("overview", f"Welcome to {dest_clean}, offering rich cultural and local experiences."),
                "best_time_to_visit": llm_result.get("best_time_to_visit", "Check the live day-by-day forecast below for your travel dates."),
                "landmarks": landmarks,
                "hidden_gems": llm_result.get("hidden_gems", []),
                "base_coords": base_coords,
                "country": dest_country,
                "timezone": resolved_geo.get("timezone"),
                "geo_source": resolved_geo.get("source"),
                "is_cataloged": True
            }

        # Curated catalog cities
        if matched_key and matched_key in AUTHENTIC_DESTINATIONS:
            data = AUTHENTIC_DESTINATIONS[matched_key]
            landmarks = [
                {
                    "name": item["title"],
                    "venue_name": item["venue_name"],
                    "category": item["category"],
                    "description": item["description"],
                    "area": item["neighborhood"],
                    "search_query": item["search_query"],
                    "lat": item["lat"],
                    "lng": item["lng"]
                }
                for item in data["landmarks"]
            ]
            if log_cb:
                await log_cb(self.agent_id, f"Loaded curated attraction catalog for {dest_clean}.")
            return {
                "overview": data["overview"],
                "best_time_to_visit": data["best_time"],
                "landmarks": landmarks,
                "hidden_gems": [
                    f"Historic backstreets and local markets across {data['districts'][0] if data['districts'] else 'the historic quarter'}",
                    f"Sunset panorama from scenic hill viewpoints overlooking {data['city']}",
                    f"Artisan craft workshops and local culinary alleys in {data['districts'][1] if len(data['districts']) > 1 else 'the cultural district'}"
                ],
                "base_coords": base_coords or data["center_coords"],
                "country": dest_country or data["country"],
                "timezone": resolved_geo.get("timezone") or CATALOG_TIMEZONES.get(matched_key),
                "geo_source": resolved_geo.get("source"),
                "is_cataloged": True
            }

        # Free keyless Wikipedia Geosearch + Photon local POIs for ANY city worldwide
        wiki_pois: List[Dict[str, Any]] = []
        local_dining_pois: List[Dict[str, Any]] = []
        local_hotel_pois: List[Dict[str, Any]] = []
        if base_coords:
            wiki_pois, local_dining_pois, local_hotel_pois = await asyncio.gather(
                fetch_wikipedia_pois(short_city, base_coords[0], base_coords[1], limit=30),
                fetch_photon_local_pois(short_city, base_coords[0], base_coords[1], "restaurant", limit=8),
                fetch_photon_local_pois(short_city, base_coords[0], base_coords[1], "hotel", limit=6),
            )

        if log_cb:
            if wiki_pois:
                await log_cb(self.agent_id, f"Discovered {len(wiki_pois)} verified local landmarks around {short_city} via Wikipedia Geosearch.")
            else:
                await log_cb(self.agent_id, f"Built neutral exploration overview for {short_city}.")

        country_suffix = f" ({dest_country})" if dest_country and dest_country.lower() not in dest_clean.lower() else ""
        if wiki_pois:
            top_names = ", ".join(p["venue_name"] for p in wiki_pois[:3])
            overview = (
                f"Personalized {request.duration_days}-day itinerary for {dest_clean}{country_suffix}, "
                f"featuring real local highlights including {top_names}, paired with mapped walking routes and Open-Meteo forecasts."
            )
            landmarks = wiki_pois
        else:
            overview = (
                f"Structured {request.duration_days}-day travel plan for {dest_clean}{country_suffix}, "
                f"built with mapped local areas, balanced pacing, and live Open-Meteo weather tracking."
            )

            def _offset(dlat: float, dlng: float) -> Tuple[Optional[float], Optional[float]]:
                if not base_coords:
                    return (None, None)
                return (round(base_coords[0] + dlat, 5), round(base_coords[1] + dlng, 5))

            c1_lat, c1_lng = _offset(0.003, 0.002)
            c2_lat, c2_lng = _offset(-0.004, 0.004)
            c3_lat, c3_lng = _offset(0.006, -0.003)
            c4_lat, c4_lng = _offset(-0.005, -0.004)

            landmarks = [
                {
                    "name": f"Central Heritage & Town Walk in {short_city}",
                    "venue_name": f"{short_city} Town Center",
                    "category": "Culture & History",
                    "description": f"Introductory walk through the central civic and historic heart of {short_city}.",
                    "area": short_city,
                    "search_query": f"City Center, {short_city}",
                    "lat": c1_lat,
                    "lng": c1_lng
                },
                {
                    "name": f"Local Cultural & Heritage Showcase in {short_city}",
                    "venue_name": f"{short_city} Cultural Quarter",
                    "category": "Culture & Heritage",
                    "description": f"Explore local traditions, craft heritage, and community landmarks in {short_city}.",
                    "area": short_city,
                    "search_query": f"Cultural Center, {short_city}",
                    "lat": c2_lat,
                    "lng": c2_lng
                },
                {
                    "name": f"Public Park & Green Walkway in {short_city}",
                    "venue_name": f"{short_city} Central Park",
                    "category": "Nature & Parks",
                    "description": f"Shaded park paths and open green space for a relaxed afternoon break in {short_city}.",
                    "area": short_city,
                    "search_query": f"Park, {short_city}",
                    "lat": c3_lat,
                    "lng": c3_lng
                },
                {
                    "name": f"Evening Market & Local Food Street in {short_city}",
                    "venue_name": f"{short_city} Main Market",
                    "category": "Market & Dining",
                    "description": f"Browse local produce, sweets, and regional eateries around {short_city}.",
                    "area": short_city,
                    "search_query": f"Market, {short_city}",
                    "lat": c4_lat,
                    "lng": c4_lng
                }
            ]

        return {
            "overview": overview,
            "best_time_to_visit": "Check the live day-by-day Open-Meteo weather forecast below for exact conditions.",
            "landmarks": landmarks,
            "local_dining_pois": local_dining_pois,
            "local_hotel_pois": local_hotel_pois,
            "hidden_gems": [
                f"Morning markets and neighborhood tea/coffee stalls in {short_city}",
                f"Golden-hour walk through central streets in {short_city}",
                f"Local artisan crafts and regional specialties in {short_city}"
            ],
            "base_coords": base_coords,
            "country": dest_country,
            "timezone": resolved_geo.get("timezone"),
            "geo_source": resolved_geo.get("source"),
            "is_cataloged": bool(wiki_pois)
        }
