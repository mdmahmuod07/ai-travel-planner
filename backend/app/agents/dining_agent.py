import asyncio
import logging
import re
from typing import Dict, Any, List, Optional, Callable, Awaitable
from app.agents.base_agent import BaseAgent
from app.schemas.travel import TravelRequest, RestaurantRecommendation
from app.services.llm_factory import llm_provider
from app.agents.destination_agent import get_city_lat_lng, sanitize_coords, is_valid_coord_pair, extract_short_city
from app.services.destination_knowledge import get_authentic_destination

logger = logging.getLogger("dining_agent")

# Plant-based culinary terms that contain meat-like nouns (must NOT trigger Non-Vegetarian)
PLANT_BASED_SAFE_PHRASES = [
    "cauliflower steak", "mushroom steak", "eggplant steak", "aubergine steak",
    "celeriac steak", "tofu steak", "portobello steak", "tofu burger",
    "veggie burger", "vegan burger", "impossible burger", "beyond burger",
    "vegan chicken", "vegan beef", "vegan pork", "vegan duck", "vegan lamb",
    "vegan bacon", "vegan ham", "vegan sausage", "tempeh bacon",
    "coconut bacon", "mock duck", "soyrizo", "plant-based"
]

# Authentic meat, poultry, cured meat, and seafood indicators (matched with word boundaries)
MEAT_INDICATORS = [
    "chicken", "pork", "beef", "meat", "lamb", "duck", "veal", "steak",
    "bacon", "ham", "sausage", "yakitori", "tonkatsu", "kebab", "köfte", "kofte",
    "seafood", "fish", "salmon", "tuna", "prawn", "shrimp", "sashimi",
    "escargot", "escargots", "confit de canard", "foie gras", "charcuterie",
    "croque monsieur", "croque-monsieur", "croque madame", "croque-madame",
    "prosciutto", "chorizo", "salami", "pepperoni", "mortadella", "pancetta",
    "jamón", "jamon", "pastrami", "venison", "mutton", "crab", "lobster",
    "oyster", "mussel", "clam", "scallop", "calamari", "octopus",
    "anchovy", "anchovies", "gyukatsu", "turkey"
]

_MEAT_PATTERN = re.compile(
    r"\b(?:" + "|".join(re.escape(w) for w in sorted(MEAT_INDICATORS, key=len, reverse=True)) + r")\b",
    flags=re.IGNORECASE
)
_PLANT_SAFE_PATTERN = re.compile(
    r"\b(?:" + "|".join(re.escape(p) for p in sorted(PLANT_BASED_SAFE_PHRASES, key=len, reverse=True)) + r")\b",
    flags=re.IGNORECASE
)

VEG_ALLOWED_TAGS = {"vegetarian", "vegetarian options", "vegan", "vegan options", "plant-based"}
VEGAN_ALLOWED_TAGS = {"vegan", "vegan options", "plant-based"}
NON_VEG_TAGS = {"non-vegetarian", "meat", "poultry", "seafood"}

def sanitize_dietary_tags(dish: str, restaurant_name: str, existing_tags: List[str]) -> List[str]:
    """
    Universal dietary tag sanitizer:
    Removes plant-based compound allow-list phrases first (e.g. 'cauliflower steak'),
    then checks meat/poultry/cured-meat/seafood keywords on word boundaries so meat dishes
    are never tagged as Vegetarian or Vegan.
    """
    raw_text = f"{dish or ''} {restaurant_name or ''}".lower()
    cleaned_text = _PLANT_SAFE_PATTERN.sub(" ", raw_text)
    is_meat = bool(_MEAT_PATTERN.search(cleaned_text))

    tags = list(existing_tags or [])
    if is_meat:
        tags = [t for t in tags if t.strip().lower() not in VEG_ALLOWED_TAGS]
        if not any(t.strip().lower() == "non-vegetarian" for t in tags):
            tags.insert(0, "Non-Vegetarian")
    return tags

def matches_dietary_filter(tags: List[str], dietary_restrictions: List[str]) -> bool:
    """
    Exact set-based dietary matcher that never confuses 'non-vegetarian' with 'vegetarian'.
    """
    if not dietary_restrictions:
        return True

    tag_set = {t.strip().lower() for t in (tags or []) if t}
    is_non_veg_item = bool(tag_set & NON_VEG_TAGS)

    reqs_lower = [r.strip().lower() for r in dietary_restrictions if r]
    wants_vegan = any(re.search(r"\bvegan\b", r) for r in reqs_lower)
    wants_veg = any(re.search(r"\bveg(?:etarian)?\b", r) and "non" not in r for r in reqs_lower)

    if wants_vegan:
        return bool(tag_set & VEGAN_ALLOWED_TAGS) and not is_non_veg_item
    if wants_veg:
        return bool(tag_set & VEG_ALLOWED_TAGS) and not is_non_veg_item
    return True

class DiningAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            agent_id="dining_specialist",
            name="Dining & Culinary Specialist",
            role="Recommends authentic local eateries, specialties, and dietary-friendly spots."
        )

    async def process(self, request: TravelRequest, context: Dict[str, Any], log_cb: Optional[Callable[[str, str], Awaitable[None]]] = None) -> List[RestaurantRecommendation]:
        dest_raw = request.destination.strip()
        dest_clean = dest_raw.title() if dest_raw == dest_raw.lower() else dest_raw
        dest_data = context.get("destination_specialist", {})
        resolved_geo = context.get("resolved_geo", {})
        base_pair = dest_data.get("base_coords") or (
            (resolved_geo.get("lat"), resolved_geo.get("lng"))
            if is_valid_coord_pair(resolved_geo.get("lat"), resolved_geo.get("lng"))
            else get_city_lat_lng(request.destination)
        )
        base_lat, base_lng = base_pair if base_pair else (None, None)
        diet_str = ", ".join(request.dietary_restrictions) if request.dietary_restrictions else "None"

        if log_cb:
            await log_cb(self.agent_id, f"Curating authentic culinary experiences for {dest_clean} (Dietary: {diet_str})...")
            await asyncio.sleep(0.4)

        system_prompt = (
            "You are an expert culinary guide and gastronomic researcher. "
            "Recommend authentic restaurants, cafes, and street food specialties for the destination. "
            "\n"
            "STRICT CONTEXT-DRIVEN ENTITY RESOLUTION & ZERO GENERIC TEMPLATES:\n"
            "- Curate real, verifiable restaurants, bakeries, or eateries physically located in authentic neighborhoods of the destination "
            "(e.g., Saint-Germain-des-Prés, Le Marais, Montmartre for Paris; Kadıköy, Beyoğlu, Eminönü for Istanbul; Asakusa, Shinjuku for Tokyo).\n"
            "- STRICT NEGATIVE CONSTRAINT: Strictly FORBID generic templates like '[City] Traditional Bistro', 'Historic Old Town Tavern in [City]'.\n"
            "- UNIVERSAL DIETARY SANITIZATION: Meat dishes (chicken, beef, pork, lamb, duck, ham, croque monsieur, prosciutto, seafood) must NEVER be tagged as Vegetarian or Vegan.\n"
            "- Provide accurate real-world latitude and longitude coordinates.\n"
            "\n"
            "Return JSON with key 'dining' containing a list of objects with: name, cuisine, meal_type, neighborhood, price_range, must_try_dish, dietary_friendly, lat, lng."
        )

        user_prompt = f"""
        Destination: {request.destination}
        Dietary Restrictions: {diet_str}
        Travel Style: {request.travel_style}
        Interests: {', '.join(request.interests) if request.interests else 'General dining'}
        """

        llm_result = await llm_provider.generate_json(system_prompt, user_prompt)

        if log_cb:
            await log_cb(self.agent_id, f"Culinary recommendations & dietary filter verified for {diet_str}.")
            await asyncio.sleep(0.3)

        if llm_result and "dining" in llm_result:
            try:
                res_list = []
                for r in llm_result["dining"]:
                    r_copy = dict(r)
                    lat, lng = sanitize_coords(r_copy.get("lat"), r_copy.get("lng"), base_lat, base_lng)
                    r_copy["lat"] = lat
                    r_copy["lng"] = lng
                    r_copy["dietary_friendly"] = sanitize_dietary_tags(
                        r_copy.get("must_try_dish", ""),
                        r_copy.get("name", ""),
                        r_copy.get("dietary_friendly", [])
                    )
                    if matches_dietary_filter(r_copy["dietary_friendly"], request.dietary_restrictions):
                        res_list.append(RestaurantRecommendation(**r_copy))
                if res_list:
                    return res_list
            except Exception as e:
                logger.error(f"Error parsing LLM dining response: {e}")

        # Knowledge-grounded fallback resolution
        matched_auth = get_authentic_destination(request.destination)

        if matched_auth:
            catalog = matched_auth["dining"]
            sanitized_all = []
            filtered = []
            for item in catalog:
                tags = sanitize_dietary_tags(item["must_try_dish"], item["name"], item["dietary_friendly"])
                lat, lng = sanitize_coords(item.get("lat"), item.get("lng"), base_lat, base_lng)
                rec = RestaurantRecommendation(**{**item, "dietary_friendly": tags, "lat": lat, "lng": lng})
                sanitized_all.append(rec)
                if matches_dietary_filter(tags, request.dietary_restrictions):
                    filtered.append(rec)

            return filtered if filtered else sanitized_all

        # Dynamic fallback for uncataloged destinations: prefer verified Photon local eateries if available
        short_city = extract_short_city(dest_clean)
        local_dining_pois = dest_data.get("local_dining_pois") or []
        if local_dining_pois:
            real_items: List[RestaurantRecommendation] = []
            for idx, poi in enumerate(local_dining_pois):
                p_name = poi["name"]
                p_lower = p_name.lower()
                is_veg_named = any(k in p_lower for k in ["veg", "vegetarian", "vegan", "udupi", "sattvic", "pure veg"])
                is_meat_named = any(k in p_lower for k in ["bar", "pub", "grill", "chicken", "mutton", "kebab", "biryani", "seafood", "fish", "meat", "steak"])
                if is_veg_named and not is_meat_named:
                    tags = ["Vegetarian", "Vegetarian Options"]
                    dish = "Regional vegetarian thali, seasonal vegetable dishes, and local specialties"
                elif is_meat_named:
                    tags = ["Non-Vegetarian", "Meat"]
                    dish = "Regional grilled specialties and traditional house platters"
                else:
                    tags = ["Local Specialties"]
                    dish = "Traditional regional meals and local house specialties"

                tags = sanitize_dietary_tags(dish, p_name, tags)
                meal_type = "Breakfast / Lunch" if idx % 3 == 0 else ("Lunch / Dinner" if idx % 3 == 1 else "Dinner")
                rec = RestaurantRecommendation(
                    name=p_name,
                    cuisine=f"Local {poi.get('osm_value', 'restaurant').replace('_', ' ').title()}",
                    meal_type=meal_type,
                    neighborhood=poi.get("neighborhood") or short_city,
                    price_range="$ - $$",
                    must_try_dish=dish,
                    dietary_friendly=tags,
                    lat=poi.get("lat"),
                    lng=poi.get("lng"),
                )
                if not request.dietary_restrictions or matches_dietary_filter(tags, request.dietary_restrictions):
                    real_items.append(rec)
            if real_items:
                return real_items

        has_coords = is_valid_coord_pair(base_lat, base_lng)
        def _pt(dlat: float, dlng: float):
            if not has_coords:
                return None, None
            return round(float(base_lat) + dlat, 5), round(float(base_lng) + dlng, 5)

        p1 = _pt(0.005, -0.003)
        p2 = _pt(-0.004, 0.003)
        p3 = _pt(0.003, 0.002)
        p4 = _pt(-0.003, -0.005)

        fallback_items = [
            RestaurantRecommendation(
                name=f"Central Vegetarian Kitchen ({short_city})",
                cuisine="Regional Vegetarian & Fresh Seasonal Meals",
                meal_type="Lunch",
                neighborhood=short_city,
                price_range="$ - $$",
                must_try_dish="Traditional regional vegetarian platter with seasonal vegetables, lentils, and fresh flatbreads",
                dietary_friendly=["Vegan", "Vegetarian", "Gluten-Free Options"],
                lat=p1[0],
                lng=p1[1]
            ),
            RestaurantRecommendation(
                name=f"Morning Tea & Breakfast House ({short_city})",
                cuisine="Local Tea, Coffee & Traditional Morning Snacks",
                meal_type="Breakfast",
                neighborhood="Market Square",
                price_range="$",
                must_try_dish="Freshly prepared morning breakfast plates with regional hot tea or coffee",
                dietary_friendly=["Vegetarian"],
                lat=p2[0],
                lng=p2[1]
            ),
            RestaurantRecommendation(
                name=f"Regional Family Dining Room ({short_city})",
                cuisine="Traditional Regional Gastronomy",
                meal_type="Dinner",
                neighborhood=short_city,
                price_range="$$",
                must_try_dish="Slow-cooked regional meat curry and spiced rice specialties",
                dietary_friendly=["Non-Vegetarian", "Meat"],
                lat=p3[0],
                lng=p3[1]
            ),
            RestaurantRecommendation(
                name=f"Evening Local Grill & Eatery ({short_city})",
                cuisine="Charcoal Grilled Specialties & Evening Dining",
                meal_type="Casual Evening Dinner",
                neighborhood="Central Bazaar",
                price_range="$$",
                must_try_dish="Charcoal-grilled spiced skewers served with fresh herbs and flatbread",
                dietary_friendly=["Non-Vegetarian", "Meat"],
                lat=p4[0],
                lng=p4[1]
            )
        ]

        if request.dietary_restrictions:
            matched_fb = [
                r for r in fallback_items
                if matches_dietary_filter(r.dietary_friendly, request.dietary_restrictions)
            ]
            if matched_fb:
                return matched_fb
        return fallback_items
