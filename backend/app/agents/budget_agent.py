import asyncio
import logging
from typing import Dict, Any, List, Optional, Callable, Awaitable
from app.agents.base_agent import BaseAgent
from app.schemas.travel import TravelRequest, BudgetBreakdown, AccommodationOption
from app.services.llm_factory import llm_provider
from app.agents.destination_agent import get_city_lat_lng, sanitize_coords, is_valid_coord_pair, extract_short_city
from app.agents.itinerary_agent import format_currency_amount
from app.services.destination_knowledge import resolve_transit_and_currency, get_authentic_destination

logger = logging.getLogger("budget_agent")

_INR_PER_UNIT: Dict[str, float] = {
    "INR": 1.0,
    "USD": 84.0,
    "EUR": 84.0 / 0.92,
    "GBP": 84.0 / 0.78,
    "JPY": 84.0 / 155.0,
    "TRY": 84.0 / 35.0,
    "AUD": 84.0 / 1.52,
    "CAD": 84.0 / 1.38,
}

def _to_inr_equivalent(amount: float, currency: str) -> float:
    return amount * _INR_PER_UNIT.get((currency or "INR").upper(), 84.0)

def compute_stay_tier(lodging_amount: float, days: int = 5, currency: str = "INR") -> str:
    """Single source of truth for stay tier classification based on nightly lodging cost."""
    nights = max(1, (days or 1) - 1)
    per_night = lodging_amount / nights
    inr_per_night = _to_inr_equivalent(per_night, currency)
    if inr_per_night <= 6500.0:
        return "budget"
    if inr_per_night >= 25000.0:
        return "luxury"
    return "moderate"

def _build_fallback_tiers(
    dest_clean: str,
    price_per_night_num: float,
    currency: str,
    base_lat: Optional[float],
    base_lng: Optional[float],
    local_hotel_pois: Optional[List[Dict[str, Any]]] = None
) -> Dict[str, List[AccommodationOption]]:
    short_city = extract_short_city(dest_clean)
    has_coords = is_valid_coord_pair(base_lat, base_lng)
    lat1 = round(float(base_lat) + 0.002, 5) if has_coords else None
    lng1 = round(float(base_lng) + 0.003, 5) if has_coords else None
    lat2 = round(float(base_lat) - 0.003, 5) if has_coords else None
    lng2 = round(float(base_lng) - 0.002, 5) if has_coords else None

    real_pois = list(local_hotel_pois or [])
    if len(real_pois) >= 2:
        def _make_real(poi: Dict[str, Any], mult: float, tier_label: str) -> AccommodationOption:
            osm_kind = poi.get("osm_value", "hotel").replace("_", " ").title()
            return AccommodationOption(
                name=poi["name"],
                type=f"{tier_label} {osm_kind}",
                neighborhood=poi.get("neighborhood") or short_city,
                price_per_night=f"{format_currency_amount(price_per_night_num * mult, currency)} / night",
                rating="4.4 / 5",
                why_recommended=f"Listed local stay in {short_city} near central attractions and transit access; verify room rates directly.",
                lat=poi.get("lat"),
                lng=poi.get("lng"),
            )

        p_a = real_pois[0]
        p_b = real_pois[1]
        p_c = real_pois[2] if len(real_pois) > 2 else p_a
        p_d = real_pois[3] if len(real_pois) > 3 else p_b
        p_e = real_pois[4] if len(real_pois) > 4 else p_a
        p_f = real_pois[5] if len(real_pois) > 5 else p_b
        return {
            "budget": [_make_real(p_a, 1.0, "Value"), _make_real(p_b, 0.92, "Budget")],
            "moderate": [_make_real(p_c, 1.0, "Comfort"), _make_real(p_d, 1.05, "Boutique")],
            "luxury": [_make_real(p_e, 1.0, "Premier"), _make_real(p_f, 1.08, "Signature")],
        }

    note = f"Representative stay profile for {short_city}; verify live room rates before booking."
    return {
        "budget": [
            AccommodationOption(
                name=f"Central Guesthouse & Budget Inn ({short_city})",
                type="Budget Guesthouse",
                neighborhood=short_city,
                price_per_night=f"{format_currency_amount(price_per_night_num, currency)} / night",
                rating="4.3 / 5",
                why_recommended=f"Clean, value-oriented lodging near transit in {short_city}. {note}",
                lat=lat1,
                lng=lng1
            ),
            AccommodationOption(
                name=f"Town Center Lodge & Rooms ({short_city})",
                type="Value Lodge",
                neighborhood="Market Quarter",
                price_per_night=f"{format_currency_amount(price_per_night_num * 0.92, currency)} / night",
                rating="4.2 / 5",
                why_recommended=f"Affordable private rooms close to local markets in {short_city}. {note}",
                lat=lat2,
                lng=lng2
            )
        ],
        "moderate": [
            AccommodationOption(
                name=f"Central Comfort Hotel ({short_city})",
                type="Mid-Range Hotel",
                neighborhood=short_city,
                price_per_night=f"{format_currency_amount(price_per_night_num, currency)} / night",
                rating="4.5 / 5",
                why_recommended=f"Well-located mid-tier stay near central attractions in {short_city}. {note}",
                lat=lat1,
                lng=lng1
            ),
            AccommodationOption(
                name=f"Parkside Suites & Inn ({short_city})",
                type="Comfort Stay",
                neighborhood="Park District",
                price_per_night=f"{format_currency_amount(price_per_night_num * 1.05, currency)} / night",
                rating="4.4 / 5",
                why_recommended=f"Comfortable rooms with convenient access across {short_city}. {note}",
                lat=lat2,
                lng=lng2
            )
        ],
        "luxury": [
            AccommodationOption(
                name=f"Premier Heritage Suites ({short_city})",
                type="Premier Hotel",
                neighborhood=short_city,
                price_per_night=f"{format_currency_amount(price_per_night_num, currency)} / night",
                rating="4.7 / 5",
                why_recommended=f"Full-service spacious suites and dining amenities in {short_city}. {note}",
                lat=lat1,
                lng=lng1
            ),
            AccommodationOption(
                name=f"Upper Town Manor & Suites ({short_city})",
                type="Luxury Stay",
                neighborhood="Upper Town",
                price_per_night=f"{format_currency_amount(price_per_night_num * 1.08, currency)} / night",
                rating="4.6 / 5",
                why_recommended=f"Quiet upper-tier rooms and hospitality in {short_city}. {note}",
                lat=lat2,
                lng=lng2
            )
        ]
    }

class BudgetAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            agent_id="budget_specialist",
            name="Budget & Accommodation Specialist",
            role="Calculates financial estimates, hotel options, and budget-saving recommendations."
        )

    async def process(self, request: TravelRequest, context: Dict[str, Any], log_cb: Optional[Callable[[str, str], Awaitable[None]]] = None) -> Dict[str, Any]:
        dest_data = context.get("destination_specialist", {})
        resolved_geo = context.get("resolved_geo", {})
        base_pair = dest_data.get("base_coords") or (
            (resolved_geo.get("lat"), resolved_geo.get("lng"))
            if is_valid_coord_pair(resolved_geo.get("lat"), resolved_geo.get("lng"))
            else get_city_lat_lng(request.destination)
        )
        base_lat, base_lng = base_pair if base_pair else (None, None)
        dest_country = dest_data.get("country") or resolved_geo.get("country") or getattr(request, "destination_country", None)
        currency = getattr(request, "currency", "INR") or "INR"
        travel_style = getattr(request, "travel_style", "Moderate") or request.budget or "Moderate"
        target_budget = getattr(request, "target_budget", None)
        dest_raw = request.destination.strip()
        dest_clean = dest_raw.title() if dest_raw == dest_raw.lower() else dest_raw

        if log_cb:
            budget_desc = f"Target: {format_currency_amount(target_budget, currency)}" if target_budget else f"{travel_style} Tier"
            await log_cb(self.agent_id, f"Calculating budget allocation and hotel curation ({budget_desc}) for {dest_clean} over {request.duration_days} days...")
            await asyncio.sleep(0.4)

        system_prompt = (
            "You are an expert travel financial analyst and accommodation specialist. "
            "Calculate realistic accommodation options and strict budget breakdowns for the trip. "
            "\n"
            "STRICT CONTEXT-DRIVEN ENTITY RESOLUTION & ZERO BASE-LOCATION BIAS:\n"
            f"- User Target Budget: {target_budget if target_budget else 'Flexible'} {currency}.\n"
            f"- User Travel Style: {travel_style}.\n"
            f"- Destination: {request.destination}.\n"
            "- STRICT CEILING ENFORCEMENT: If target_budget is specified, Total Trip Cost MUST be <= target_budget. "
            "The sum of accommodation, dining, activities, local_transport, and miscellaneous must not exceed target_budget.\n"
            "- DYNAMIC ACCOMMODATION ADAPTATION:\n"
            "  * Look up physically existing, authentic hotels and boutique stays in authentic neighborhoods of the destination "
            "(e.g., Sultanahmet, Beyoğlu, Beşiktaş for Istanbul; Le Marais, Montmartre for Paris; Manhattan, Brooklyn for New York).\n"
            "  * If budget is modest, recommend authentic top-rated hostels, guesthouses, or budget hotels (e.g., Cheers Hostel, Antique Hostel for Istanbul).\n"
            "  * If moderate, recommend comfortable 3-4 star boutique hotels (e.g. Sirkeci Mansion, Hotel Sultania for Istanbul).\n"
            "  * If luxury, recommend world-class 5-star properties (e.g. Çırağan Palace Kempinski, Four Seasons for Istanbul).\n"
            "- STRICT NEGATIVE CONSTRAINT: Strictly FORBID generic placeholder syntax like '[City] Central City Hotel', '[City] Boutique Hotel'.\n"
            "\n"
            "Return JSON with keys: 'accommodations' (list of objects with name, type, neighborhood, price_per_night, rating, why_recommended, lat, lng) "
            "and 'budget_breakdown' (object with accommodation, dining, activities_and_tours, local_transport, miscellaneous, total_estimated, currency, target_budget, saving_tips)."
        )

        user_prompt = f"""
        Destination: {request.destination}
        Duration: {request.duration_days} days
        Target Budget: {target_budget} {currency}
        Travel Style: {travel_style}
        Companions: {request.companions}
        """

        llm_result = await llm_provider.generate_json(system_prompt, user_prompt)

        if log_cb:
            await log_cb(self.agent_id, f"Accommodation selection & cost projection finalized in {currency}.")
            await asyncio.sleep(0.3)

        if llm_result and "accommodations" in llm_result and "budget_breakdown" in llm_result:
            try:
                accs = []
                for a in llm_result["accommodations"]:
                    a_copy = dict(a)
                    lat, lng = sanitize_coords(a_copy.get("lat"), a_copy.get("lng"), base_lat, base_lng)
                    a_copy["lat"] = lat
                    a_copy["lng"] = lng
                    accs.append(AccommodationOption(**a_copy))
                b_data = llm_result["budget_breakdown"]
                b_data["currency"] = currency
                b_data["target_budget"] = target_budget
                budget = BudgetBreakdown(**b_data)
                return {"accommodations": accs, "budget_breakdown": budget}
            except Exception as e:
                logger.error(f"Error parsing LLM budget output: {e}")

        # Deterministic financial allocation adhering strictly to target_budget ceiling
        days = request.duration_days
        nights = max(1, days - 1)

        if target_budget and target_budget > 0:
            total_cost = float(target_budget)
        else:
            style_lower = travel_style.lower()
            if style_lower == "budget":
                daily_rate = 8000.0 if currency == "INR" else 95.0
            elif style_lower == "luxury":
                daily_rate = 40000.0 if currency == "INR" else 480.0
            else:
                daily_rate = 18000.0 if currency == "INR" else 215.0
            total_cost = daily_rate * days

        # Proportional allocation (Sum = 100% of ceiling)
        tot_acc = round(total_cost * 0.40)
        tot_food = round(total_cost * 0.25)
        tot_act = round(total_cost * 0.15)
        tot_trans = round(total_cost * 0.10)
        tot_misc = round(total_cost * 0.10)
        diff = total_cost - (tot_acc + tot_food + tot_act + tot_trans + tot_misc)
        tot_misc += diff

        price_per_night_num = tot_acc / nights

        # Knowledge-grounded accommodation lookup
        matched_auth = get_authentic_destination(request.destination)
        stay_tier = compute_stay_tier(tot_acc, days, currency)

        accommodation_tiers: Dict[str, List[AccommodationOption]] = {}
        if matched_auth:
            dest_catalog = matched_auth["hotels"]
            for tier_key in ("budget", "moderate", "luxury"):
                tier_items = dest_catalog.get(tier_key) or []
                accommodation_tiers[tier_key] = [
                    AccommodationOption(
                        name=h["name"],
                        type=h["type"],
                        neighborhood=h["neighborhood"],
                        price_per_night=f"{format_currency_amount(price_per_night_num, currency)} / night",
                        rating=h["rating"],
                        why_recommended=h["why_recommended"],
                        lat=h["lat"],
                        lng=h["lng"]
                    )
                    for h in tier_items
                ]
            hotels = list(accommodation_tiers.get(stay_tier) or accommodation_tiers.get("moderate") or [])
        else:
            local_hotel_pois = dest_data.get("local_hotel_pois") or []
            accommodation_tiers = _build_fallback_tiers(
                dest_clean, price_per_night_num, currency, base_lat, base_lng, local_hotel_pois=local_hotel_pois
            )
            hotels = list(accommodation_tiers.get(stay_tier) or accommodation_tiers["moderate"])

        transit_info = resolve_transit_and_currency(request.destination, country_hint=dest_country)
        saving_tips = [
            f"Strict Budget Ceiling Enforced: Total estimated cost ({format_currency_amount(total_cost, currency)}) matches your budget target.",
            f"Use the local {transit_info['transit_card']} for all metro, bus, and public transit rather than point-to-point taxis.",
            "Book accommodation stays 3 to 4 weeks in advance to secure early-bird seasonal rates.",
            "Take advantage of midday set lunch menus at traditional neighborhood eateries for high culinary quality at lower daytime prices."
        ]

        budget_obj = BudgetBreakdown(
            accommodation=format_currency_amount(tot_acc, currency),
            dining=format_currency_amount(tot_food, currency),
            activities_and_tours=format_currency_amount(tot_act, currency),
            local_transport=format_currency_amount(tot_trans, currency),
            miscellaneous=format_currency_amount(tot_misc, currency),
            total_estimated=format_currency_amount(total_cost, currency),
            currency=currency,
            target_budget=target_budget,
            saving_tips=saving_tips
        )

        return {
            "accommodations": hotels,
            "accommodation_tiers": accommodation_tiers,
            "budget_breakdown": budget_obj
        }
