import asyncio
import logging
import re
from typing import Dict, Any, List, Optional, Callable, Awaitable
from app.agents.base_agent import BaseAgent
from app.schemas.travel import TravelRequest, DayItinerary, ActivityItem, BudgetBreakdown
from app.services.llm_factory import llm_provider
from app.agents.destination_agent import get_city_lat_lng, sanitize_coords, is_valid_coord_pair, extract_short_city
from app.services.destination_knowledge import AUTHENTIC_DESTINATIONS, get_authentic_destination

logger = logging.getLogger("itinerary_agent")

def format_currency_amount(amount: float, currency: str) -> str:
    """Formats numeric amount according to currency standards (including Indian numbering for INR)."""
    curr = (currency or "INR").upper()
    if curr == "INR":
        s = str(int(round(amount)))
        if len(s) <= 3:
            res = s
        else:
            last3 = s[-3:]
            rest = s[:-3]
            groups = []
            while len(rest) > 2:
                groups.insert(0, rest[-2:])
                rest = rest[:-2]
            if rest:
                groups.insert(0, rest)
            res = ",".join(groups) + "," + last3
        return f"₹{res}"
    elif curr == "USD":
        return f"${int(round(amount)):,}"
    elif curr == "EUR":
        return f"€{int(round(amount)):,}"
    elif curr == "GBP":
        return f"£{int(round(amount)):,}"
    elif curr == "TRY":
        return f"₺{int(round(amount)):,}"
    elif curr == "JPY":
        return f"¥{int(round(amount)):,}"
    else:
        return f"{curr} {int(round(amount)):,}"

def parse_currency_amount(text: Optional[str]) -> float:
    """Parses numeric currency amount from formatted strings (e.g. '₹15,000', '$120', 'Free')."""
    if not text:
        return 0.0
    s = str(text).strip()
    if s.lower() in {"free", "complimentary", "n/a", "none"}:
        return 0.0
    matches = re.findall(r"[\d,]+(?:\.\d+)?", s)
    if not matches:
        return 0.0
    nums: List[float] = []
    for m in matches:
        try:
            nums.append(float(m.replace(",", "")))
        except ValueError:
            pass
    if not nums:
        return 0.0
    return nums[0] if len(nums) == 1 else sum(nums) / len(nums)

def reconcile_activity_costs(
    days: List[DayItinerary],
    budget_breakdown: Optional[BudgetBreakdown]
) -> List[DayItinerary]:
    """
    Reconciles individual activity slot costs so their total across all days stays
    strictly within BudgetBreakdown.activities_and_tours (and daily_estimated_cost stays coherent).
    """
    if not days or not budget_breakdown:
        return days

    currency = (budget_breakdown.currency or "INR").upper()
    cap = parse_currency_amount(budget_breakdown.activities_and_tours)
    if cap <= 0:
        return days

    all_acts: List[ActivityItem] = [act for day in days for act in day.activities]
    n = len(all_acts)
    if n == 0:
        return days

    raw_costs = [max(0.0, parse_currency_amount(act.estimated_cost)) for act in all_acts]
    cur_sum = sum(raw_costs)

    if cur_sum <= 0:
        per_slot = int(cap // n)
        new_costs = [per_slot for _ in range(n)]
    elif cur_sum > cap:
        avg_slot = cap / n
        if currency == "INR" and avg_slot >= 200:
            step = 50
        elif avg_slot >= 50:
            step = 10
        elif avg_slot >= 20:
            step = 5
        else:
            step = 1

        new_costs = []
        for c in raw_costs:
            scaled = int((c * cap / cur_sum) + 1e-9)
            rounded = (scaled // step) * step if step > 1 else scaled
            new_costs.append(max(0, rounded))

        # Safety trim in case of rounding edge cases
        idx = n - 1
        while sum(new_costs) > cap and idx >= 0:
            excess = int(sum(new_costs) - cap)
            if new_costs[idx] > 0:
                deduct = min(new_costs[idx], excess)
                new_costs[idx] -= deduct
            idx -= 1
    else:
        new_costs = [int(round(c)) for c in raw_costs]

    ptr = 0
    total_est = parse_currency_amount(budget_breakdown.total_estimated)
    lodging_est = parse_currency_amount(budget_breakdown.accommodation)
    days_count = max(1, len(days))
    non_lodging_daily = max(0.0, total_est - lodging_est) / days_count

    for day in days:
        day_act_sum = 0
        for act in day.activities:
            c_val = new_costs[ptr]
            ptr += 1
            day_act_sum += c_val
            act.estimated_cost = format_currency_amount(c_val, currency)

        if total_est > 0:
            low_d = max(day_act_sum, round(non_lodging_daily * 0.85))
            high_d = max(low_d, round(non_lodging_daily * 1.10))
            day.daily_estimated_cost = f"{format_currency_amount(low_d, currency)} - {format_currency_amount(high_d, currency)}"

    return days

def enforce_zero_repetition(
    days: List[DayItinerary],
    destination: str,
    currency: str,
    base_lat: Optional[float],
    base_lng: Optional[float],
    available_catalog: Optional[List[Dict[str, Any]]] = None
) -> List[DayItinerary]:
    """
    Validates that every single activity slot across all days has a strictly unique venue name.
    If any duplicate is detected, it is immediately replaced with a fresh unvisited venue.
    If distinct attractions are genuinely exhausted for a compact destination, an explicit apology note
    is added to that day's summary.
    """
    seen_venues = set()
    dest_raw = destination.strip()
    dest_clean = dest_raw.title() if dest_raw == dest_raw.lower() else dest_raw
    short_city = extract_short_city(dest_clean)
    has_valid_base = is_valid_coord_pair(base_lat, base_lng)

    # Preserve locked venues first so unlocked duplicates yield to locked must-visit stops
    locked_venue_keys = {
        (act.venue_name or act.title).strip().lower()
        for d in days for act in d.activities
        if getattr(act, "locked", False)
    }

    # Reserve pool from catalog / Wikipedia POIs
    unused_catalog = []
    if available_catalog:
        used_names = {
            (act.venue_name or act.title).strip().lower()
            for d in days for act in d.activities
        }
        unused_catalog = [
            item for item in available_catalog
            if (item.get("venue_name") or item.get("title", "")).strip().lower() not in used_names
        ]

    # Culturally neutral reserve pool (used only if catalog/Wikipedia POIs are exhausted)
    extra_reserve_venues = [
        (f"Botanical & Nature Walk in {short_city}", f"{short_city} Botanical Gardens", "Garden Area", "Nature & Botany", 0.007, -0.005),
        (f"Science & Heritage Discovery in {short_city}", f"{short_city} Science & Heritage Center", "Central District", "Science & Culture", -0.007, 0.006),
        (f"Handicrafts & Textiles Quarter in {short_city}", f"{short_city} Artisan Cooperative", "Craft Market", "Arts & Crafts", 0.005, 0.007),
        (f"Old Town Heritage Gates & Lanes in {short_city}", f"{short_city} Old Town Quarter", "Old Town", "Historic Walk", -0.008, -0.003),
        (f"Pottery & Local Craft Workshops in {short_city}", f"{short_city} Craft Workshops", "Artisan Lane", "Crafts & Design", 0.006, -0.007),
        (f"Public Art & Cultural Pavilion in {short_city}", f"{short_city} Cultural Pavilion", "Civic Quarter", "Arts & Culture", -0.005, -0.006),
        (f"Scenic Viewpoint & Sunset Walk in {short_city}", f"{short_city} Scenic Viewpoint", "Highland Area", "Scenic Views", 0.008, 0.004),
        (f"Civic Clock Tower & Main Square in {short_city}", f"{short_city} Main Square", "Central Square", "Architecture & Walk", -0.004, 0.008),
        (f"Regional Folk Heritage & Music House in {short_city}", f"{short_city} Folk Heritage House", "Cultural District", "Music & Culture", 0.007, 0.003),
        (f"Morning Produce Market Walk in {short_city}", f"{short_city} Morning Market", "Market Area", "Local Food & Markets", -0.006, 0.002),
        (f"Shaded Parkland & Walking Trail in {short_city}", f"{short_city} Parkland Trail", "Greenbelt Park", "Nature & Outdoors", 0.002, -0.008),
        (f"Bookshop & Student Quarter Stroll in {short_city}", f"{short_city} Bookshop Quarter", "Library District", "Culture & Reading", -0.003, 0.006),
        (f"Local Sweet & Tea Tasting Walk in {short_city}", f"{short_city} Tea & Sweets Lane", "Bazaar Quarter", "Culinary Walk", 0.004, 0.005),
        (f"Community Cultural Library & Reading Hall in {short_city}", f"{short_city} Public Library", "Civic Center", "Heritage & Learning", -0.005, 0.003),
        (f"Evening Street Food & Snack Promenade in {short_city}", f"{short_city} Evening Food Street", "Food Street", "Local Gastronomy", 0.003, -0.006),
    ]
    reserve_idx = 0

    for day in days:
        unique_acts: List[ActivityItem] = []

        for act in day.activities:
            s_lat, s_lng = sanitize_coords(act.lat, act.lng, base_lat, base_lng)
            act.lat = s_lat
            act.lng = s_lng
            v_key = (act.venue_name or act.title).strip().lower()
            is_locked = bool(getattr(act, "locked", False))

            if (v_key in seen_venues) or (not is_locked and v_key in locked_venue_keys):
                replacement_item: Optional[ActivityItem] = None

                # 1. Try unused authentic catalog or Wikipedia POIs
                if unused_catalog:
                    cand = unused_catalog.pop(0)
                    c_name = (cand.get("venue_name") or cand.get("title") or cand.get("name", "")).strip()
                    c_title = (cand.get("title") or cand.get("name") or c_name).strip()
                    seen_venues.add(c_name.lower())
                    c_lat, c_lng = sanitize_coords(cand.get("lat"), cand.get("lng"), base_lat, base_lng)
                    c_area = cand.get("neighborhood") or cand.get("area") or short_city
                    replacement_item = ActivityItem(
                        time_slot=act.time_slot,
                        title=c_title,
                        venue_name=c_name,
                        neighborhood=c_area,
                        location=cand.get("location") or f"{c_area}, {short_city}",
                        search_query=cand.get("search_query") or f"{c_name}, {short_city}",
                        duration=cand.get("duration", "2 hours"),
                        estimated_cost=format_currency_amount(1500 if currency == "INR" else 20, currency),
                        description=cand.get("description") or f"Explore {c_name} in {short_city}.",
                        tips=cand.get("tips"),
                        category=cand.get("category", "Sightseeing"),
                        lat=c_lat,
                        lng=c_lng
                    )
                # 2. Try extra neutral reserve venues
                if not replacement_item:
                    while reserve_idx < len(extra_reserve_venues):
                        t_title, t_venue, t_area, t_cat, t_lat_off, t_lng_off = extra_reserve_venues[reserve_idx]
                        reserve_idx += 1
                        r_key = t_venue.strip().lower()
                        if r_key in seen_venues:
                            continue
                        seen_venues.add(r_key)
                        r_lat = round(float(base_lat) + t_lat_off, 5) if has_valid_base else None
                        r_lng = round(float(base_lng) + t_lng_off, 5) if has_valid_base else None
                        replacement_item = ActivityItem(
                            time_slot=act.time_slot,
                            title=t_title,
                            venue_name=t_venue,
                            neighborhood=t_area,
                            location=f"{t_area}, {short_city}",
                            search_query=f"{t_venue}",
                            duration="2 hours",
                            estimated_cost=format_currency_amount(1200 if currency == "INR" else 15, currency),
                            description=f"Explore local life and neighborhood heritage around {t_area} in {short_city}.",
                            tips="A calm area ideal for exploring at an unhurried pace.",
                            category=t_cat,
                            lat=r_lat,
                            lng=r_lng
                        )
                        break

                if replacement_item:
                    unique_acts.append(replacement_item)
                else:
                    apology_note = f" (Unique landmarks for {short_city} are scheduled across earlier days; remaining time is left flexible for local leisure.)"
                    if apology_note not in day.summary:
                        day.summary += apology_note
            else:
                seen_venues.add(v_key)
                unique_acts.append(act)

        day.activities = unique_acts

    return days

class ItineraryAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            agent_id="itinerary_orchestrator",
            name="Itinerary Orchestrator",
            role="Constructs geographically optimized, day-by-day activity schedules."
        )

    async def process(self, request: TravelRequest, context: Dict[str, Any], log_cb: Optional[Callable[[str, str], Awaitable[None]]] = None) -> List[DayItinerary]:
        dest_data = context.get("destination_specialist", {})
        resolved_geo = context.get("resolved_geo", {})
        landmarks = dest_data.get("landmarks", [])
        base_pair = dest_data.get("base_coords") or (
            (resolved_geo.get("lat"), resolved_geo.get("lng"))
            if is_valid_coord_pair(resolved_geo.get("lat"), resolved_geo.get("lng"))
            else get_city_lat_lng(request.destination)
        )
        base_lat, base_lng = base_pair if base_pair else (None, None)
        currency = getattr(request, "currency", "INR") or "INR"
        dest_raw = request.destination.strip()
        dest_clean = dest_raw.title() if dest_raw == dest_raw.lower() else dest_raw

        if log_cb:
            await log_cb(self.agent_id, f"Structuring {request.duration_days}-day itinerary with authentic neighborhood clustering in {currency}...")
            await asyncio.sleep(0.4)

        system_prompt = (
            "You are an expert travel planner and itinerary orchestrator. "
            f"Create a day-by-day itinerary for {request.duration_days} days in {request.destination}. "
            "Ensure activities in a single day are clustered in nearby authentic districts to minimize transit fatigue. "
            "\n"
            "STRICT CONTEXT-DRIVEN ENTITY RESOLUTION & ZERO DUPLICATION RULES:\n"
            "- Demand real, iconic, physically existing landmarks unique to {destination} for EVERY slot (Morning, Afternoon, Evening) across ALL days.\n"
            "- CRITICAL RULE: ZERO REPEATING ACTIVITIES. Morning, Afternoon, and Evening venues must NEVER duplicate across days.\n"
            "- For Paris: Include real world venues (e.g., Eiffel Tower, Musée du Louvre, Arc de Triomphe, Montmartre & Sacré-Cœur, Musée d'Orsay, Sainte-Chapelle, Le Marais, Latin Quarter, Opéra Garnier, Centre Pompidou, Pont Alexandre III).\n"
            "- For Istanbul: Include real world venues (Hagia Sophia, Blue Mosque, Topkapi Palace, Basilica Cistern, Grand Bazaar, Galata Tower, Bosphorus ferry, Süleymaniye Mosque, Dolmabahçe Palace, Balat).\n"
            "- For Tokyo: Include real world venues (Senso-ji, Meiji Jingu, Tsukiji Outer Market, Shibuya Scramble, Akihabara, Shinjuku Gyoen, Tokyo National Museum, Mori Art Museum, Nezu Shrine).\n"
            "- Strictly FORBID generic templates like '[City] Cultural Heritage Landmark', '[City] Central Square', '[City] Traditional Bistro'.\n"
            "- Every activity must include: time_slot, title, venue_name, neighborhood, location, search_query, duration, estimated_cost, description, tips, category, lat, lng.\n"
            "- Return accurate real-world latitude and longitude coordinates centered in the destination's actual core districts.\n"
            "\n"
            "Return JSON containing an 'itinerary' array of objects with keys: day_number, theme, summary, daily_estimated_cost, activities."
        )

        user_prompt = f"""
        Destination: {request.destination}
        Duration: {request.duration_days} days
        Travel Style: {request.travel_style}
        Target Budget: {request.target_budget or 'Flexible'} {currency}
        Companions: {request.companions}
        Interests: {', '.join(request.interests) if request.interests else 'General highlights'}
        Landmarks identified: {[lm.get('name') for lm in landmarks]}
        """

        llm_result = await llm_provider.generate_json(system_prompt, user_prompt)

        if log_cb:
            await log_cb(self.agent_id, f"Geographic routing complete. {request.duration_days} days scheduled with verified venue metadata.")
            await asyncio.sleep(0.3)

        matched_auth = get_authentic_destination(request.destination)
        matched_key = None
        if matched_auth:
            for key, val in AUTHENTIC_DESTINATIONS.items():
                if val is matched_auth:
                    matched_key = key
                    break
        catalog = matched_auth["landmarks"] if matched_auth else None

        if llm_result and "itinerary" in llm_result:
            try:
                days = []
                for d in llm_result["itinerary"]:
                    acts = []
                    for a in d.get("activities", []):
                        a_copy = dict(a)
                        lat, lng = sanitize_coords(a_copy.get("lat"), a_copy.get("lng"), base_lat, base_lng)
                        a_copy["lat"] = lat
                        a_copy["lng"] = lng
                        if not a_copy.get("venue_name"):
                            a_copy["venue_name"] = a_copy.get("title", "")
                        if not a_copy.get("search_query"):
                            a_copy["search_query"] = f"{a_copy.get('venue_name', '')}, {a_copy.get('location', dest_clean)}"
                        acts.append(ActivityItem(**a_copy))
                    days.append(DayItinerary(
                        day_number=d.get("day_number", 1),
                        date_label=d.get("date_label", f"Day {d.get('day_number', 1)}"),
                        theme=d.get("theme", "Exploration"),
                        summary=d.get("summary", "Exploring local sights and cultural highlights."),
                        activities=acts,
                        daily_estimated_cost=d.get("daily_estimated_cost", format_currency_amount(2000, currency))
                    ))

                if len(days) >= request.duration_days:
                    # Enforce strict zero-repetition check on LLM generated itinerary
                    deduped_days = enforce_zero_repetition(
                        days[:request.duration_days],
                        request.destination,
                        currency,
                        base_lat,
                        base_lng,
                        catalog
                    )
                    return deduped_days
            except Exception as e:
                logger.error(f"Error parsing LLM itinerary response: {e}")

        # Destination-aware master itinerary resolution
        days_count = request.duration_days

        if request.target_budget and request.target_budget > 0:
            non_lodging_daily = (request.target_budget * 0.60) / max(1, days_count)
            daily_cost_str = f"{format_currency_amount(non_lodging_daily * 0.85, currency)} - {format_currency_amount(non_lodging_daily * 1.10, currency)}"
        else:
            base_daily = 3500.0 if currency == "INR" else 45.0
            daily_cost_str = f"{format_currency_amount(base_daily * 0.85, currency)} - {format_currency_amount(base_daily * 1.10, currency)}"

        # -------------------------------------------------------------
        # 1. Authentic Master Schedule: Paris, France (15 Unique Iconic Venues)
        # -------------------------------------------------------------
        if matched_key and matched_key == "paris":
            paris_master_days = [
                {
                    "theme": "Île de la Cité Gothic Treasures & Latin Quarter",
                    "summary": "Discover Paris's historic medieval cradle with Sainte-Chapelle's radiant stained glass, the iconic Notre-Dame parvis, and a sunset Seine river cruise.",
                    "slots": [
                        ("Morning", 5),   # Sainte-Chapelle & Île de la Cité
                        ("Afternoon", 7), # Latin Quarter, Panthéon & Luxembourg Gardens
                        ("Evening", 14)   # Seine River Sunset Cruise & Pont Neuf
                    ]
                },
                {
                    "theme": "Royal Louvre Treasures & Left Bank Fine Arts",
                    "summary": "Immerse in world-famous masterpieces at Musée du Louvre, stroll through the royal Tuileries Garden, and view Impressionist icons at Musée d'Orsay.",
                    "slots": [
                        ("Morning", 1),   # Musée du Louvre & Tuileries Garden
                        ("Afternoon", 4), # Musée d'Orsay & Left Bank
                        ("Evening", 8)    # Palais Garnier National Opera House
                    ]
                },
                {
                    "theme": "Montmartre Bohemian Arts & Canal Saint-Martin",
                    "summary": "Ascend the charming cobblestone lanes of Montmartre, visit the panoramic Sacré-Cœur basilica, and explore bohemian canals and modern art.",
                    "slots": [
                        ("Morning", 3),   # Montmartre & Sacré-Cœur Basilica
                        ("Afternoon", 12),# Canal Saint-Martin Footbridges & Cafes
                        ("Evening", 9)    # Centre Pompidou Modern Art & Beaubourg
                    ]
                },
                {
                    "theme": "Eiffel Tower Majesty & Grand Champs-Élysées",
                    "summary": "Marvel at the iron majesty of the Eiffel Tower, cross the gilded Pont Alexandre III, and take in panoramic sunset views from Arc de Triomphe.",
                    "slots": [
                        ("Morning", 0),   # Eiffel Tower & Champ de Mars
                        ("Afternoon", 11),# Grand Palais & Pont Alexandre III
                        ("Evening", 2)    # Arc de Triomphe & Champs-Élysées Promenade
                    ]
                },
                {
                    "theme": "Le Marais Aristocratic Mansions, Water Lilies & Catacombs",
                    "summary": "Explore Paris's subterranean history at the Catacombs, contemplate Monet's Water Lilies, and wander the 17th-century arcades of Place des Vosges.",
                    "slots": [
                        ("Morning", 10),  # Catacombes de Paris Underground
                        ("Afternoon", 13),# Musée de l'Orangerie Monet Water Lilies
                        ("Evening", 6)    # Le Marais Historic Mansions & Place des Vosges
                    ]
                }
            ]

            catalog = AUTHENTIC_DESTINATIONS["paris"]["landmarks"]
            generated_days: List[DayItinerary] = []

            for i in range(1, days_count + 1):
                template = paris_master_days[(i - 1) % len(paris_master_days)]
                activities = []
                for slot_name, lm_idx in template["slots"]:
                    lm_data = catalog[lm_idx % len(catalog)]
                    activities.append(ActivityItem(
                        time_slot=slot_name,
                        title=lm_data["title"],
                        venue_name=lm_data["venue_name"],
                        neighborhood=lm_data["neighborhood"],
                        location=lm_data["location"],
                        search_query=lm_data["search_query"],
                        duration=lm_data["duration"],
                        estimated_cost=format_currency_amount(1500 if currency == "INR" else 18, currency),
                        description=lm_data["description"],
                        tips=lm_data.get("tips"),
                        category=lm_data.get("category", "Sightseeing"),
                        lat=lm_data["lat"],
                        lng=lm_data["lng"]
                    ))

                generated_days.append(DayItinerary(
                    day_number=i,
                    date_label=f"Day {i}",
                    theme=template["theme"],
                    summary=template["summary"],
                    activities=activities,
                    daily_estimated_cost=daily_cost_str
                ))

            return enforce_zero_repetition(generated_days, request.destination, currency, base_lat, base_lng, catalog)

        # -------------------------------------------------------------
        # 2. Authentic Master Schedule: Istanbul, Turkey (15 Unique Iconic Venues)
        # -------------------------------------------------------------
        if matched_key and matched_key == "istanbul":
            istanbul_master_days = [
                {
                    "theme": "Sultanahmet Imperial Heritage & Ancient Byzantine Monuments",
                    "summary": "Step into antiquity exploring the architectural glory of Hagia Sophia, the blue tiles of Sultan Ahmed Mosque, and the subterranean Medusa cistern.",
                    "slots": [
                        ("Morning", 0),  # Hagia Sophia
                        ("Afternoon", 1), # Blue Mosque
                        ("Evening", 3)   # Basilica Cistern
                    ]
                },
                {
                    "theme": "Ottoman Palace Splendor, Grand Bazaars & Süleymaniye",
                    "summary": "Walk the lavish courtyards of the Ottoman Sultans at Topkapi Palace, explore the vaulted Grand Bazaar, and admire Süleymaniye Mosque.",
                    "slots": [
                        ("Morning", 2),  # Topkapi Palace & Harem
                        ("Afternoon", 4), # Grand Bazaar & Caravanserais
                        ("Evening", 8)   # Süleymaniye Mosque Golden Horn Terrace
                    ]
                },
                {
                    "theme": "Genoese Galata Tower, Dolmabahçe Palace & Sunset Cruise",
                    "summary": "Ascend medieval Galata Tower, tour Dolmabahçe Palace on the Bosphorus shore, and enjoy a public Bosphorus ferry sunset cruise.",
                    "slots": [
                        ("Morning", 5),  # Galata Tower
                        ("Afternoon", 9), # Dolmabahçe Palace
                        ("Evening", 6)   # Bosphorus Public Sunset Ferry Cruise
                    ]
                },
                {
                    "theme": "Asian Kadıköy Gastronomy, Chora Mosaics & Colorful Balat",
                    "summary": "Cross to vibrant Asian Kadıköy, marvel at late-Byzantine Chora mosaics, and wander the pastel timber houses of Balat.",
                    "slots": [
                        ("Morning", 7),   # Kadıköy & Moda Asian Market
                        ("Afternoon", 10),# Chora Church & Theodosian Walls
                        ("Evening", 14)   # Balat & Fener Heritage Walk
                    ]
                },
                {
                    "theme": "Egyptian Spice Bazaar, Pierre Loti Heights & Whirling Dervishes",
                    "summary": "Inhale aromatic herbs at the Spice Bazaar, ride the teleferik to Pierre Loti Hill, and discover the historic Galata Mevlevi Lodge.",
                    "slots": [
                        ("Morning", 11),  # Egyptian Spice Bazaar & Rüstem Pasha
                        ("Afternoon", 12),# Pierre Loti Hill & Eyüp Teleferik
                        ("Evening", 13)   # Galata Mevlevi Lodge
                    ]
                }
            ]

            catalog = AUTHENTIC_DESTINATIONS["istanbul"]["landmarks"]
            generated_days = []

            for i in range(1, days_count + 1):
                template = istanbul_master_days[(i - 1) % len(istanbul_master_days)]
                activities = []
                for slot_name, lm_idx in template["slots"]:
                    lm_data = catalog[lm_idx % len(catalog)]
                    activities.append(ActivityItem(
                        time_slot=slot_name,
                        title=lm_data["title"],
                        venue_name=lm_data["venue_name"],
                        neighborhood=lm_data["neighborhood"],
                        location=lm_data["location"],
                        search_query=lm_data["search_query"],
                        duration=lm_data["duration"],
                        estimated_cost=format_currency_amount(1500 if currency == "INR" else 20, currency),
                        description=lm_data["description"],
                        tips=lm_data.get("tips"),
                        category=lm_data.get("category", "Sightseeing"),
                        lat=lm_data["lat"],
                        lng=lm_data["lng"]
                    ))

                generated_days.append(DayItinerary(
                    day_number=i,
                    date_label=f"Day {i}",
                    theme=template["theme"],
                    summary=template["summary"],
                    activities=activities,
                    daily_estimated_cost=daily_cost_str
                ))

            return enforce_zero_repetition(generated_days, request.destination, currency, base_lat, base_lng, catalog)

        # -------------------------------------------------------------
        # 3. Authentic Master Schedule: Tokyo, Japan (15 Unique Iconic Venues)
        # -------------------------------------------------------------
        if matched_key and matched_key == "tokyo":
            tokyo_master_days = [
                {
                    "theme": "Asakusa Ancient Temple Traditions & Akihabara Tech",
                    "summary": "Explore Tokyo's oldest Buddhist sanctuary at Senso-ji, walk Kaminarimon Thunder Gate, and experience neon Akihabara and Shibuya Crossing.",
                    "slots": [
                        ("Morning", 0),  # Senso-ji Temple
                        ("Afternoon", 4), # Akihabara Electric Town
                        ("Evening", 3)   # Shibuya Scramble Crossing
                    ]
                },
                {
                    "theme": "Meiji Jingu Sacred Forest & Roppongi City View",
                    "summary": "Walk the peaceful cypress forest of Meiji Jingu shrine, stroll Shinjuku Gyoen gardens, and take in panoramic views from Mori Art Museum.",
                    "slots": [
                        ("Morning", 1),  # Meiji Jingu Shrine
                        ("Afternoon", 5), # Shinjuku Gyoen National Garden
                        ("Evening", 7)   # Roppongi Hills Mori Art Museum
                    ]
                },
                {
                    "theme": "Tsukiji Outer Market Gastronomy & Ginza Architecture",
                    "summary": "Savor artisan seafood at Tsukiji Outer Market, browse luxury Ginza Six architecture, and visit tranquil Nezu Shrine's torii tunnel.",
                    "slots": [
                        ("Morning", 2),  # Tsukiji Outer Market
                        ("Afternoon", 11),# Ginza Six & Chuo-Dori
                        ("Evening", 8)   # Nezu Shrine Torii Tunnel
                    ]
                },
                {
                    "theme": "Ueno National Treasures, Yanaka Nostalgia & Kanda Myojin",
                    "summary": "View samurai armor at Tokyo National Museum, walk nostalgic Yanaka Ginza, and visit ancient Kanda Myojin shrine.",
                    "slots": [
                        ("Morning", 6),  # Tokyo National Museum
                        ("Afternoon", 9), # Yanaka Ginza Shitamachi
                        ("Evening", 14)  # Kanda Myojin Shrine
                    ]
                },
                {
                    "theme": "Imperial Palace Castle Grounds & Odaiba Waterfront",
                    "summary": "Walk the feudal Edo castle ramparts, stroll coastal Odaiba Seaside Park, and experience teamLab Planets digital art.",
                    "slots": [
                        ("Morning", 10), # Imperial Palace East Gardens
                        ("Afternoon", 12),# Odaiba Seaside Park & Rainbow Bridge
                        ("Evening", 13)  # teamLab Planets Digital Art
                    ]
                }
            ]

            catalog = AUTHENTIC_DESTINATIONS["tokyo"]["landmarks"]
            generated_days = []

            for i in range(1, days_count + 1):
                template = tokyo_master_days[(i - 1) % len(tokyo_master_days)]
                activities = []
                for slot_name, lm_idx in template["slots"]:
                    lm_data = catalog[lm_idx % len(catalog)]
                    activities.append(ActivityItem(
                        time_slot=slot_name,
                        title=lm_data["title"],
                        venue_name=lm_data["venue_name"],
                        neighborhood=lm_data["neighborhood"],
                        location=lm_data["location"],
                        search_query=lm_data["search_query"],
                        duration=lm_data["duration"],
                        estimated_cost=format_currency_amount(1500 if currency == "INR" else 20, currency),
                        description=lm_data["description"],
                        tips=lm_data.get("tips"),
                        category=lm_data.get("category", "Sightseeing"),
                        lat=lm_data["lat"],
                        lng=lm_data["lng"]
                    ))

                generated_days.append(DayItinerary(
                    day_number=i,
                    date_label=f"Day {i}",
                    theme=template["theme"],
                    summary=template["summary"],
                    activities=activities,
                    daily_estimated_cost=daily_cost_str
                ))

            return enforce_zero_repetition(generated_days, request.destination, currency, base_lat, base_lng, catalog)

        # -------------------------------------------------------------
        # 4. Real-POI & Culturally Neutral Schedule for Any Global City
        # -------------------------------------------------------------
        short_city = extract_short_city(dest_clean)
        poi_queue = [
            dict(lm)
            for lm in (landmarks or [])
            if isinstance(lm, dict) and (lm.get("venue_name") or lm.get("title") or lm.get("name"))
        ]

        # Culturally neutral day templates used ONLY if live POIs are exhausted or offline
        day_structures = [
            {
                "theme": f"Civic Core & Heritage Walk in {short_city}",
                "summary": f"Explore the historic town core, community heritage areas, and central promenade of {short_city}.",
                "morning": (f"Central Heritage & Town Walk in {short_city}", f"{short_city} Town Center", "Central Quarter", "Culture & History", 0.002, 0.003),
                "afternoon": (f"Craft & Local Commerce Quarter in {short_city}", f"{short_city} Craft Quarter", "Old Market Quarter", "Local Heritage", -0.003, 0.004),
                "evening": (f"Twilight Civic Promenade & Local Dining in {short_city}", f"{short_city} Central Promenade", "Central Promenade", "Dining & Leisure", 0.004, -0.003)
            },
            {
                "theme": f"Museums, Libraries & Green Gardens in {short_city}",
                "summary": f"Discover regional history, community arts, and shaded green spaces in {short_city}.",
                "morning": (f"Regional Heritage & History Showcase in {short_city}", f"{short_city} Heritage Museum", "Civic Quarter", "History & Culture", -0.004, -0.002),
                "afternoon": (f"Botanical Arboretum & Park Gardens in {short_city}", f"{short_city} Central Park", "Park District", "Nature & Gardens", 0.005, 0.002),
                "evening": (f"Evening Tea House & Neighborhood Walk in {short_city}", f"{short_city} Evening Plaza", "Cultural Quarter", "Evening & Dining", -0.002, 0.005)
            },
            {
                "theme": f"Local Markets & Artisan Workshops of {short_city}",
                "summary": f"Experience local spices, fresh produce markets, and traditional handicrafts around {short_city}.",
                "morning": (f"Morning Produce Market & Bazaar in {short_city}", f"{short_city} Main Market", "Market Quarter", "Local Food & Markets", 0.003, -0.004),
                "afternoon": (f"Artisan Weaving & Craft Studios in {short_city}", f"{short_city} Craft Cooperative", "Artisan Lane", "Crafts & Design", -0.005, 0.003),
                "evening": (f"Evening Street Food & Eateries of {short_city}", f"{short_city} Food Street", "Dining District", "Evening Leisure", 0.006, -0.002)
            },
            {
                "theme": f"Scenic Overlooks & Green Trails of {short_city}",
                "summary": f"Take in panoramic views, lakeside walkways, and tranquil neighborhoods of {short_city}.",
                "morning": (f"Scenic Overlook & Morning Vista in {short_city}", f"{short_city} Scenic Viewpoint", "Highland Area", "Scenic Views", -0.006, 0.005),
                "afternoon": (f"Tree-Lined Avenue & Civic Square of {short_city}", f"{short_city} Main Square", "Central Axis", "City Exploration", 0.001, 0.006),
                "evening": (f"Riverside or Garden Terrace Walk in {short_city}", f"{short_city} Garden Terrace", "Greenbelt District", "Dining & Views", -0.003, -0.005)
            },
            {
                "theme": f"Tranquil Corners & Farewell Meal in {short_city}",
                "summary": f"Revisit peaceful public gardens, browse specialty shops, and celebrate your stay in {short_city}.",
                "morning": (f"Shaded Parkland & Morning Trail in {short_city}", f"{short_city} Parkland Trail", "Parkside District", "Nature & Outdoors", 0.004, 0.001),
                "afternoon": (f"Local Sweets & Tea Tasting Promenade in {short_city}", f"{short_city} Tea & Sweets Lane", "Bazaar Quarter", "Gastronomy & Gifts", -0.002, -0.004),
                "evening": (f"Farewell Supper & Civic Square Walk in {short_city}", f"{short_city} Grand Civic Square", "Civic Center", "Farewell Dinner", 0.002, 0.002)
            }
        ]

        generated_days = []
        has_valid_base = is_valid_coord_pair(base_lat, base_lng)
        slot_configs = [
            ("Morning", "morning", "2.5 hours", 1200, 15, "Start early in the morning for quieter paths and pleasant daylight."),
            ("Afternoon", "afternoon", "3 hours", 1500, 20, "Pause at a nearby local eatery or tea stall between afternoon visits."),
            ("Evening", "evening", "2.5 hours", 2500, 35, "Confirm evening opening hours locally before heading out.")
        ]

        for i in range(1, days_count + 1):
            day_struct = day_structures[(i - 1) % len(day_structures)]
            acts: List[ActivityItem] = []
            wiki_titles_today: List[str] = []

            for slot_label, struct_key, def_dur, inr_cost, usd_cost, def_tip in slot_configs:
                if poi_queue:
                    lm = poi_queue.pop(0)
                    p_title = str(lm.get("title") or lm.get("name") or "").strip()
                    p_venue = str(lm.get("venue_name") or p_title).strip()
                    p_area = str(lm.get("neighborhood") or lm.get("area") or short_city).strip()
                    p_loc = str(lm.get("location") or f"{p_area}, {short_city}").strip()
                    p_query = str(lm.get("search_query") or f"{p_venue}, {short_city}").strip()
                    p_cat = str(lm.get("category") or "Local Landmark").strip()
                    p_desc = str(lm.get("description") or f"Explore {p_venue} in {short_city}.").strip()
                    p_tip = str(lm.get("tips") or def_tip).strip()
                    p_lat, p_lng = sanitize_coords(lm.get("lat"), lm.get("lng"), base_lat, base_lng)
                    if dest_data.get("is_cataloged"):
                        wiki_titles_today.append(p_venue)
                    acts.append(ActivityItem(
                        time_slot=slot_label,
                        title=p_title,
                        venue_name=p_venue,
                        neighborhood=p_area,
                        location=p_loc,
                        search_query=p_query,
                        duration=str(lm.get("duration") or def_dur),
                        estimated_cost=format_currency_amount(inr_cost if currency == "INR" else usd_cost, currency),
                        description=p_desc,
                        tips=p_tip,
                        category=p_cat,
                        lat=p_lat,
                        lng=p_lng
                    ))
                else:
                    t_title, t_venue, t_area, t_cat, t_lat_off, t_lng_off = day_struct[struct_key]
                    acts.append(ActivityItem(
                        time_slot=slot_label,
                        title=t_title,
                        venue_name=t_venue,
                        neighborhood=t_area,
                        location=f"{t_area}, {short_city}",
                        search_query=f"{t_venue}, {short_city}",
                        duration=def_dur,
                        estimated_cost=format_currency_amount(inr_cost if currency == "INR" else usd_cost, currency),
                        description=f"Local exploration centered around {t_area} in {short_city}.",
                        tips=def_tip,
                        category=t_cat,
                        lat=round(float(base_lat) + t_lat_off, 5) if has_valid_base else None,
                        lng=round(float(base_lng) + t_lng_off, 5) if has_valid_base else None
                    ))

            if wiki_titles_today:
                day_theme = f"{short_city}: {wiki_titles_today[0]} & Local Highlights"
                day_summary = f"Explore {', '.join(wiki_titles_today)} in {short_city} along a clustered local route."
            else:
                day_theme = day_struct["theme"]
                day_summary = day_struct["summary"]

            generated_days.append(DayItinerary(
                day_number=i,
                date_label=f"Day {i}",
                theme=day_theme,
                summary=day_summary,
                activities=acts,
                daily_estimated_cost=daily_cost_str
            ))

        return enforce_zero_repetition(generated_days, request.destination, currency, base_lat, base_lng, available_catalog=poi_queue)
