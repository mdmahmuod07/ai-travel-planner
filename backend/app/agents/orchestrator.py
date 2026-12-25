import asyncio
import uuid
import logging
import traceback
from datetime import datetime
from typing import Dict, Any, List, Callable, Awaitable, Optional
from app.schemas.travel import (
    TravelRequest, TravelPlanResponse, AgentStepLog, RefineRequest, DayItinerary,
    BudgetBreakdown, RestaurantRecommendation, AccommodationOption
)
from app.agents.destination_agent import (
    DestinationAgent,
    get_city_lat_lng,
    get_jittered_coords,
    resolve_destination_geo,
    is_valid_coord_pair,
    extract_short_city,
)
from app.agents.itinerary_agent import (
    ItineraryAgent,
    enforce_zero_repetition,
    reconcile_activity_costs,
    parse_currency_amount,
    format_currency_amount,
)
from app.agents.budget_agent import BudgetAgent, compute_stay_tier, _build_fallback_tiers
from app.agents.dining_agent import DiningAgent, VEG_ALLOWED_TAGS, NON_VEG_TAGS
from app.agents.packing_agent import PackingAgent
from app.services.llm_factory import llm_provider, start_llm_call_tracking
from app.services.destination_knowledge import get_authentic_destination

logger = logging.getLogger("orchestrator")

def build_execution_audit(
    itinerary_days: List[DayItinerary],
    budget_breakdown: Any,
    dining_list: List[Any],
    default_currency: str,
    llm_call_count: int
) -> Dict[str, Any]:
    """Computes live deterministic guardrail audit metrics from generated outputs."""
    execution_mode = (
        "Hybrid LLM + Code Guardrails"
        if llm_call_count > 0
        else "Offline Deterministic Engine (0 LLM API calls)"
    )

    all_acts = [act for day in itinerary_days for act in day.activities]
    unique_keys = {(act.venue_name or act.title).strip().lower() for act in all_acts}
    total_slots = len(all_acts)
    unique_venues = len(unique_keys)
    duplicate_count = total_slots - unique_venues

    total_est_num = parse_currency_amount(getattr(budget_breakdown, "total_estimated", None)) if budget_breakdown else 0.0
    raw_target = getattr(budget_breakdown, "target_budget", None) if budget_breakdown else None
    target_num = float(raw_target) if raw_target else total_est_num
    budget_drift = round(abs(target_num - total_est_num), 2)

    act_cap_num = parse_currency_amount(getattr(budget_breakdown, "activities_and_tours", None)) if budget_breakdown else 0.0
    act_sum_num = round(sum(parse_currency_amount(act.estimated_cost) for act in all_acts), 2)

    non_veg_flagged_count = 0
    dietary_conflicts = 0
    for r in (dining_list or []):
        tags_l = {str(t).strip().lower() for t in (getattr(r, "dietary_friendly", None) or [])}
        if tags_l & NON_VEG_TAGS:
            non_veg_flagged_count += 1
        if (tags_l & NON_VEG_TAGS) and (tags_l & VEG_ALLOWED_TAGS):
            dietary_conflicts += 1

    valid_coords_count = sum(
        1 for act in all_acts
        if act.lat is not None and act.lng is not None and not (act.lat == 0 and act.lng == 0)
    )

    return {
        "execution_mode": execution_mode,
        "guardrail_report": {
            "total_slots": total_slots,
            "unique_venues": unique_venues,
            "duplicate_count": duplicate_count,
            "currency": getattr(budget_breakdown, "currency", default_currency) if budget_breakdown else default_currency,
            "target_budget_amount": target_num,
            "total_estimated_amount": total_est_num,
            "budget_drift": budget_drift,
            "activities_budget_amount": act_cap_num,
            "activities_sum_amount": act_sum_num,
            "activities_within_cap": act_sum_num <= (act_cap_num + 1e-6) if act_cap_num > 0 else True,
            "non_veg_flagged_count": non_veg_flagged_count,
            "dietary_conflicts": dietary_conflicts,
            "valid_coords_count": valid_coords_count
        }
    }

class MultiAgentOrchestrator:
    def __init__(self):
        self.destination_agent = DestinationAgent()
        self.itinerary_agent = ItineraryAgent()
        self.budget_agent = BudgetAgent()
        self.dining_agent = DiningAgent()
        self.packing_agent = PackingAgent()

    async def generate_trip_plan(
        self,
        request: TravelRequest,
        log_callback: Optional[Callable[[str, str, str], Awaitable[None]]] = None
    ) -> TravelPlanResponse:
        """
        Executes the full multi-agent pipeline sequentially & concurrently where appropriate,
        building up context and logging every agent action step.
        """
        trip_id = f"trip_{uuid.uuid4().hex[:8]}"
        logs: List[AgentStepLog] = []

        async def _log(agent_id: str, message: str, status: str = "working"):
            agent_names = {
                "destination_specialist": "Destination Specialist",
                "itinerary_orchestrator": "Itinerary Orchestrator",
                "budget_specialist": "Budget & Accommodation Specialist",
                "dining_specialist": "Dining Specialist",
                "packing_specialist": "Packing & Safety Specialist"
            }
            entry = AgentStepLog(
                agent_id=agent_id,
                agent_name=agent_names.get(agent_id, agent_id),
                status=status,
                message=message,
                timestamp=datetime.now().strftime("%H:%M:%S")
            )
            logs.append(entry)
            if log_callback:
                await log_callback(agent_id, message, status)

        context: Dict[str, Any] = {}
        llm_tracker = start_llm_call_tracking()

        try:
            # 0. Resolve accurate destination coordinates & metadata
            resolved_geo = await resolve_destination_geo(request)
            context["resolved_geo"] = resolved_geo
            if is_valid_coord_pair(resolved_geo.get("lat"), resolved_geo.get("lng")):
                await _log(
                    "destination_specialist",
                    f"Resolved coordinates ({resolved_geo['lat']}, {resolved_geo['lng']}) via {resolved_geo.get('source')}..."
                )

            # 1. Destination Agent
            await _log("destination_specialist", f"Initializing research on {request.destination}...")
            dest_result = await self.destination_agent.process(
                request, context, lambda aid, msg: _log(aid, msg, "working")
            )
            context["destination_specialist"] = dest_result
            await _log("destination_specialist", f"Completed attraction & landmark analysis.", "completed")

            # 2. Parallel Agent Execution: Itinerary, Budget, Dining, Packing
            await _log("itinerary_orchestrator", f"Dispatching agents for day-by-day scheduling, budget allocation, food curation, and packing checklist...")

            # Run Itinerary, Budget, Dining, Packing concurrently with context
            itinerary_task = self.itinerary_agent.process(request, context, lambda aid, msg: _log(aid, msg, "working"))
            budget_task = self.budget_agent.process(request, context, lambda aid, msg: _log(aid, msg, "working"))
            dining_task = self.dining_agent.process(request, context, lambda aid, msg: _log(aid, msg, "working"))
            packing_task = self.packing_agent.process(request, context, lambda aid, msg: _log(aid, msg, "working"))

            itinerary_res, budget_res, dining_res, packing_res = await asyncio.gather(
                itinerary_task, budget_task, dining_task, packing_task
            )
        except Exception as e:
            logger.error(f"Error in multi-agent orchestration pipeline: {e}\n{traceback.format_exc()}")
            raise e

        # Enforce strict zero repetition & valid finite coordinates across all days and slots
        resolved_pair = dest_result.get("base_coords") or (
            (resolved_geo.get("lat"), resolved_geo.get("lng"))
            if is_valid_coord_pair(resolved_geo.get("lat"), resolved_geo.get("lng"))
            else get_city_lat_lng(request.destination)
        )
        base_lat, base_lng = resolved_pair if resolved_pair else (None, None)
        auth_data = get_authentic_destination(request.destination)
        catalog = auth_data.get("landmarks", []) if auth_data else dest_result.get("landmarks", [])
        itinerary_res = enforce_zero_repetition(
            itinerary_res,
            destination=request.destination,
            currency=request.currency,
            base_lat=base_lat,
            base_lng=base_lng,
            available_catalog=catalog
        )

        # Reconcile activity slot costs strictly within BudgetBreakdown.activities_and_tours
        budget_breakdown_obj = budget_res.get("budget_breakdown")
        itinerary_res = reconcile_activity_costs(itinerary_res, budget_breakdown_obj)

        audit = build_execution_audit(
            itinerary_res,
            budget_breakdown_obj,
            dining_res,
            request.currency,
            llm_tracker["count"]
        )

        await _log("itinerary_orchestrator", "Synthesizing all agent outputs & running guardrail verification...", "completed")

        dest_raw = request.destination.strip()
        dest_display = dest_raw.title() if dest_raw == dest_raw.lower() else dest_raw
        is_cataloged = bool(auth_data is not None or llm_tracker["count"] > 0)

        return TravelPlanResponse(
            trip_id=trip_id,
            destination=dest_display,
            origin=request.origin,
            start_date=request.start_date,
            duration_days=request.duration_days,
            overview=dest_result.get("overview", ""),
            best_time_to_visit=dest_result.get("best_time_to_visit", ""),
            itinerary=itinerary_res,
            accommodations=budget_res.get("accommodations", []),
            accommodation_tiers=budget_res.get("accommodation_tiers"),
            dining=dining_res,
            budget_breakdown=budget_breakdown_obj,
            packing_checklist=packing_res.get("packing_checklist", []),
            travel_tips=packing_res.get("travel_tips"),
            agent_logs=logs,
            execution_mode=audit["execution_mode"],
            guardrail_report=audit["guardrail_report"],
            center_coords=[base_lat, base_lng] if is_valid_coord_pair(base_lat, base_lng) else None,
            destination_country=dest_result.get("country") or resolved_geo.get("country"),
            destination_timezone=dest_result.get("timezone") or resolved_geo.get("timezone"),
            is_cataloged_destination=is_cataloged,
            geo_source=dest_result.get("geo_source") or resolved_geo.get("source"),
            extra_landmarks=dest_result.get("landmarks", []) if not is_cataloged else None
        )

    async def refine_trip_plan(
        self,
        refine_req: RefineRequest,
        log_callback: Optional[Callable[[str, str, str], Awaitable[None]]] = None
    ) -> TravelPlanResponse:
        """
        Conversational Multi-Agent refinement: Updates an existing trip plan
        based on the user's natural language tweak instructions.
        """
        current_plan = refine_req.current_plan
        instruction = refine_req.user_instruction
        if current_plan.center_coords and len(current_plan.center_coords) == 2 and is_valid_coord_pair(current_plan.center_coords[0], current_plan.center_coords[1]):
            base_lat, base_lng = float(current_plan.center_coords[0]), float(current_plan.center_coords[1])
        else:
            fallback_coords = get_city_lat_lng(current_plan.destination)
            base_lat, base_lng = fallback_coords if fallback_coords else (None, None)
        llm_tracker = start_llm_call_tracking()

        async def _log(agent_id: str, message: str, status: str = "working"):
            if log_callback:
                await log_callback(agent_id, message, status)

        await _log("itinerary_orchestrator", f"Processing refinement request: '{instruction}'...")
        await asyncio.sleep(0.5)

        system_prompt = (
            "You are an expert multi-agent travel refinement system. "
            "Given an existing travel plan JSON and a user's refinement instruction, "
            "modify the itinerary, activities, dining recommendations, or budget where requested. "
            "Return the full updated TravelPlanResponse JSON structure."
        )

        user_prompt = f"""
        User Refinement Instruction: "{instruction}"
        Current Plan JSON: {current_plan.model_dump_json()}
        """

        llm_result = await llm_provider.generate_json(system_prompt, user_prompt)

        if llm_result:
            try:
                updated_plan = TravelPlanResponse(**llm_result)
                # Preserve any locked stops from current_plan
                locked_map = {
                    (day.day_number, idx): act
                    for day in current_plan.itinerary
                    for idx, act in enumerate(day.activities)
                    if getattr(act, "locked", False)
                }
                for day in updated_plan.itinerary:
                    for idx in range(len(day.activities)):
                        if (day.day_number, idx) in locked_map:
                            day.activities[idx] = locked_map[(day.day_number, idx)]

                auth_data = get_authentic_destination(current_plan.destination)
                catalog = auth_data.get("landmarks", []) if auth_data else (current_plan.extra_landmarks or None)
                curr_plan_curr = updated_plan.budget_breakdown.currency if updated_plan.budget_breakdown else "INR"
                updated_plan.itinerary = enforce_zero_repetition(
                    updated_plan.itinerary,
                    destination=current_plan.destination,
                    currency=curr_plan_curr,
                    base_lat=base_lat,
                    base_lng=base_lng,
                    available_catalog=catalog
                )
                updated_plan.itinerary = reconcile_activity_costs(updated_plan.itinerary, updated_plan.budget_breakdown)
                audit = build_execution_audit(
                    updated_plan.itinerary,
                    updated_plan.budget_breakdown,
                    updated_plan.dining,
                    curr_plan_curr,
                    llm_tracker["count"]
                )
                updated_plan.execution_mode = audit["execution_mode"]
                updated_plan.guardrail_report = audit["guardrail_report"]
                updated_plan.center_coords = [base_lat, base_lng] if is_valid_coord_pair(base_lat, base_lng) else current_plan.center_coords
                updated_plan.origin = current_plan.origin
                updated_plan.start_date = current_plan.start_date
                updated_plan.destination_country = current_plan.destination_country
                updated_plan.destination_timezone = current_plan.destination_timezone
                updated_plan.is_cataloged_destination = current_plan.is_cataloged_destination
                updated_plan.geo_source = current_plan.geo_source
                updated_plan.accommodation_tiers = current_plan.accommodation_tiers
                updated_plan.extra_landmarks = current_plan.extra_landmarks
                await _log("itinerary_orchestrator", "Successfully refined travel plan with AI Agents!", "completed")
                return updated_plan
            except Exception as e:
                logger.error(f"Error parsing refined LLM plan: {e}\n{traceback.format_exc()}")

        # Rule-based fallback refinement logic
        await _log("itinerary_orchestrator", "Applying custom multi-agent refinement to active schedule...", "working")
        await asyncio.sleep(0.35)

        updated_plan_dict = current_plan.model_dump()
        inst_lower = instruction.lower()
        curr = updated_plan_dict.get("budget_breakdown", {}).get("currency", "INR")
        dest_str = current_plan.destination.lower()
        short_city = extract_short_city(current_plan.destination)
        is_tokyo = "tokyo" in dest_str
        is_istanbul = "istanbul" in dest_str or "turkey" in dest_str
        is_paris = "paris" in dest_str or "france" in dest_str

        # Detect target day number if mentioned; default cleanly to Day 1
        target_day_num = None
        for d_num in range(1, max(16, len(updated_plan_dict["itinerary"]) + 1)):
            if f"day {d_num}" in inst_lower or f"day-{d_num}" in inst_lower or f"d{d_num}" in inst_lower:
                target_day_num = d_num
                break
        target_day = min(
            target_day_num if target_day_num is not None else 1,
            max(1, len(updated_plan_dict["itinerary"]))
        )

        used_venues = {
            (a.get("venue_name") or a.get("title") or "").strip().lower()
            for d in updated_plan_dict["itinerary"]
            for a in d.get("activities", [])
        }
        extra_pool = [
            lm for lm in (current_plan.extra_landmarks or [])
            if (lm.get("venue_name") or lm.get("title") or "").strip().lower() not in used_venues
        ]

        def _pick_unused_extra(keywords: List[str]) -> Optional[Dict[str, Any]]:
            for lm in extra_pool:
                hay = f"{lm.get('title', '')} {lm.get('category', '')} {lm.get('description', '')}".lower()
                if any(kw in hay for kw in keywords):
                    return lm
            return extra_pool[0] if extra_pool else None

        def _apply_extra_to_slot(act: Dict[str, Any], lm: Dict[str, Any]) -> None:
            s_lat = lm.get("lat")
            s_lng = lm.get("lng")
            if not is_valid_coord_pair(s_lat, s_lng):
                s_lat, s_lng = get_jittered_coords(base_lat, base_lng)
            act["title"] = lm.get("title") or lm.get("venue_name") or act["title"]
            act["venue_name"] = lm.get("venue_name") or act["title"]
            act["neighborhood"] = lm.get("neighborhood") or lm.get("area") or short_city
            act["search_query"] = lm.get("search_query") or f"{act['venue_name']}, {short_city}"
            act["description"] = lm.get("description") or f"Explore {act['venue_name']} in {short_city}."
            act["location"] = lm.get("location") or f"{act['neighborhood']}, {short_city}"
            act["category"] = lm.get("category") or "Local Highlight"
            act["lat"] = round(float(s_lat), 5)
            act["lng"] = round(float(s_lng), 5)

        if any(kw in inst_lower for kw in ["nature", "park", "garden", "outdoor", "relax", "calm"]):
            for day in updated_plan_dict["itinerary"]:
                if day["day_number"] != target_day:
                    continue
                target_act = next(
                    (a for a in day["activities"] if a["time_slot"].lower() == "afternoon" and not a.get("locked")),
                    None
                ) or next((a for a in day["activities"] if not a.get("locked")), None)
                if target_act is not None:
                    act = target_act
                    if is_paris:
                        act["title"] = "Jardin du Luxembourg & Medici Fountain Promenade"
                        act["venue_name"] = "Jardin du Luxembourg"
                        act["neighborhood"] = "6th Arrondissement (Saint-Germain)"
                        act["search_query"] = "Jardin du Luxembourg, Paris"
                        act["description"] = "Stroll the Medici fountain, tree-lined promenades, and flowerbeds of the Luxembourg Gardens."
                        act["location"] = "Jardin du Luxembourg, 75006 Paris, France"
                        act["category"] = "Nature & Parks"
                        act["lat"] = 48.8462
                        act["lng"] = 2.3444
                    elif is_tokyo:
                        act["title"] = "Shinjuku Gyoen National Garden & Greenhouse Walk"
                        act["venue_name"] = "Shinjuku Gyoen National Garden"
                        act["neighborhood"] = "Shinjuku, Shinjuku Ward"
                        act["search_query"] = "Shinjuku Gyoen National Garden, Tokyo"
                        act["description"] = "Stroll along traditional Japanese landscaped ponds, maple walking paths, and historic imperial greenhouses."
                        act["location"] = "Shinjuku, Shinjuku Ward, Tokyo"
                        act["category"] = "Nature & Parks"
                        act["lat"] = 35.6852
                        act["lng"] = 139.7100
                    elif is_istanbul:
                        act["title"] = "Gülhane Park & Historic Bosphorus Gardens Walk"
                        act["venue_name"] = "Gülhane Park"
                        act["neighborhood"] = "Cankurtaran, Fatih"
                        act["search_query"] = "Gülhane Park, Fatih, Istanbul"
                        act["description"] = "Stroll through the historic imperial gardens of the Ottoman sultans, shaded by centuries-old plane trees with sweeping vistas over the Bosphorus strait."
                        act["location"] = "Cankurtaran, Fatih, Istanbul"
                        act["category"] = "Nature & Parks"
                        act["lat"] = 41.0135
                        act["lng"] = 28.9818
                    else:
                        cand = _pick_unused_extra(["garden", "park", "lake", "botanical", "zoo", "nature"])
                        if cand:
                            _apply_extra_to_slot(act, cand)
                        else:
                            lat, lng = get_jittered_coords(base_lat, base_lng)
                            act["title"] = f"Botanical Gardens & Park Walk in {short_city}"
                            act["venue_name"] = f"{short_city} Botanical Park"
                            act["neighborhood"] = "Park District"
                            act["search_query"] = f"Botanical Gardens, {short_city}"
                            act["description"] = f"Relaxing walk through shaded green paths and local parkland in {short_city}."
                            act["location"] = f"Park District, {short_city}"
                            act["category"] = "Nature & Outdoors"
                            act["lat"] = lat
                            act["lng"] = lng
                break

        elif any(kw in inst_lower for kw in ["museum", "art", "culture", "indoor", "rain"]):
            for day in updated_plan_dict["itinerary"]:
                if day["day_number"] != target_day:
                    continue
                target_act = next(
                    (a for a in day["activities"] if a["time_slot"].lower() in ("afternoon", "morning") and not a.get("locked")),
                    None
                ) or next((a for a in day["activities"] if not a.get("locked")), None)
                if target_act is not None:
                    act = target_act
                    if is_paris:
                        act["title"] = "Musée d'Orsay Impressionist Masterpieces"
                        act["venue_name"] = "Musée d'Orsay"
                        act["neighborhood"] = "7th Arrondissement (Left Bank)"
                        act["search_query"] = "Musée d'Orsay, Paris"
                        act["description"] = "Admire peerless Impressionist collections by Monet, Van Gogh, and Renoir inside the Beaux-Arts railway terminal."
                        act["location"] = "1 Rue de la Légion d'Honneur, 75007 Paris, France"
                        act["category"] = "Culture & Art"
                        act["lat"] = 48.8599
                        act["lng"] = 2.3266
                    elif is_tokyo:
                        act["title"] = "Tokyo National Museum & Ueno Cultural Park"
                        act["venue_name"] = "Tokyo National Museum"
                        act["neighborhood"] = "Ueno Park, Taito Ward"
                        act["search_query"] = "Tokyo National Museum, Ueno, Tokyo"
                        act["description"] = "Explore ancient samurai armor, national treasures, and curated Japanese lacquerware with expert gallery exhibits."
                        act["location"] = "Ueno Park, Taito Ward, Tokyo"
                        act["category"] = "Culture & Art"
                        act["lat"] = 35.7188
                        act["lng"] = 139.7765
                    elif is_istanbul:
                        act["title"] = "Istanbul Archaeological Museums & Imperial Antiquities"
                        act["venue_name"] = "Istanbul Archaeological Museums (İstanbul Arkeoloji Müzeleri)"
                        act["neighborhood"] = "Cankurtaran, Fatih"
                        act["search_query"] = "Istanbul Archaeological Museums, Fatih, Istanbul"
                        act["description"] = "Discover the celebrated Alexander Sarcophagus, ancient Mesopotamian artifacts, and Ottoman imperial antiquity halls located next to Topkapi Palace."
                        act["location"] = "Cankurtaran, Fatih, Istanbul"
                        act["category"] = "Culture & Art"
                        act["lat"] = 41.0117
                        act["lng"] = 28.9812
                    else:
                        cand = _pick_unused_extra(["museum", "palace", "gallery", "library", "hall", "temple"])
                        if cand:
                            _apply_extra_to_slot(act, cand)
                        else:
                            lat, lng = get_jittered_coords(base_lat, base_lng)
                            act["title"] = f"Heritage Museum & Indoor Gallery in {short_city}"
                            act["venue_name"] = f"{short_city} Cultural Gallery"
                            act["neighborhood"] = "Civic Quarter"
                            act["search_query"] = f"Museum, {short_city}"
                            act["description"] = f"Rain-safe indoor visit exploring regional art, crafts, and history of {short_city}."
                            act["location"] = f"Civic Quarter, {short_city}"
                            act["category"] = "Culture & Indoor"
                            act["lat"] = lat
                            act["lng"] = lng
                break

        elif any(kw in inst_lower for kw in ["market", "shop", "bazaar", "food", "street food"]):
            for day in updated_plan_dict["itinerary"]:
                if day["day_number"] != target_day:
                    continue
                for act in reversed(day["activities"]):
                    if not act.get("locked"):
                        cand = _pick_unused_extra(["market", "bazaar", "street", "plaza"])
                        if cand:
                            _apply_extra_to_slot(act, cand)
                        else:
                            lat, lng = get_jittered_coords(base_lat, base_lng)
                            act["title"] = f"Local Market & Culinary Walk in {short_city}"
                            act["venue_name"] = f"{short_city} Central Market"
                            act["neighborhood"] = "Market Quarter"
                            act["search_query"] = f"Market, {short_city}"
                            act["description"] = f"Browse regional spices, crafts, and authentic local street food stalls in {short_city}."
                            act["location"] = f"Market Quarter, {short_city}"
                            act["category"] = "Markets & Culinary"
                            act["lat"] = lat
                            act["lng"] = lng
                        break
                break

        elif "budget" in inst_lower or "cheaper" in inst_lower or "luxury" in inst_lower or "upgrade" in inst_lower:
            factor = 0.85 if ("budget" in inst_lower or "cheaper" in inst_lower) else 1.25
            b_dict = updated_plan_dict.get("budget_breakdown") or {}
            cur_total = b_dict.get("target_budget") or parse_currency_amount(b_dict.get("total_estimated"))
            if cur_total > 0:
                next_total = round(float(cur_total) * factor)
                acc = round(next_total * 0.40)
                din = round(next_total * 0.25)
                acts_b = round(next_total * 0.15)
                trn = round(next_total * 0.10)
                msc = next_total - (acc + din + acts_b + trn)
                b_dict["accommodation"] = format_currency_amount(acc, curr)
                b_dict["dining"] = format_currency_amount(din, curr)
                b_dict["activities_and_tours"] = format_currency_amount(acts_b, curr)
                b_dict["local_transport"] = format_currency_amount(trn, curr)
                b_dict["miscellaneous"] = format_currency_amount(msc, curr)
                b_dict["total_estimated"] = format_currency_amount(next_total, curr)
                b_dict["target_budget"] = float(next_total)
                tip = (
                    "Refined for lower budget (-15%): prioritized public transit and value dining."
                    if factor < 1
                    else "Upgraded experience (+25%): expanded activity & dining flexibility."
                )
                b_dict.setdefault("saving_tips", []).insert(0, tip)

                # Keep stay tier & nightly rates synchronized with refined lodging budget
                days_cnt = len(updated_plan_dict.get("itinerary") or []) or getattr(current_plan, "duration_days", 5) or 5
                nights_cnt = max(1, days_cnt - 1)
                per_night = acc / nights_cnt
                next_tier = compute_stay_tier(acc, days_cnt, curr)
                tiers_map = updated_plan_dict.get("accommodation_tiers")
                if not isinstance(tiers_map, dict) or not tiers_map.get(next_tier):
                    auth_d = get_authentic_destination(current_plan.destination)
                    if auth_d and isinstance(auth_d.get("hotels"), dict):
                        tiers_map = {
                            tk: [
                                AccommodationOption(
                                    name=h["name"],
                                    type=h["type"],
                                    neighborhood=h["neighborhood"],
                                    price_per_night=f"{format_currency_amount(per_night, curr)} / night",
                                    rating=h["rating"],
                                    why_recommended=h["why_recommended"],
                                    lat=h.get("lat"),
                                    lng=h.get("lng"),
                                ).model_dump()
                                for h in (auth_d["hotels"].get(tk) or [])
                            ]
                            for tk in ("budget", "moderate", "luxury")
                        }
                    else:
                        built_tiers = _build_fallback_tiers(
                            short_city,
                            per_night,
                            curr,
                            base_lat,
                            base_lng,
                        )
                        tiers_map = {tk: [opt.model_dump() for opt in opts] for tk, opts in built_tiers.items()}
                    updated_plan_dict["accommodation_tiers"] = tiers_map

                selected_stays = [dict(s) for s in (tiers_map.get(next_tier) or tiers_map.get("moderate") or [])]
                for idx_s, stay_item in enumerate(selected_stays):
                    stay_rate = per_night if idx_s == 0 else per_night * 0.96
                    stay_item["price_per_night"] = f"{format_currency_amount(stay_rate, curr)} / night"
                if selected_stays:
                    updated_plan_dict["accommodations"] = selected_stays

        # Log completion
        step_entry = AgentStepLog(
            agent_id="itinerary_orchestrator",
            agent_name="Itinerary Orchestrator",
            status="completed",
            message=f"Refinement applied: '{instruction}'",
            timestamp=datetime.now().strftime("%H:%M:%S")
        )
        updated_plan_dict["agent_logs"].append(step_entry.model_dump())

        # Enforce zero repetition, reconcile costs & build audit on refined itinerary
        auth_data = get_authentic_destination(current_plan.destination)
        catalog = auth_data.get("landmarks", []) if auth_data else (current_plan.extra_landmarks or None)
        day_objs = [DayItinerary(**d) for d in updated_plan_dict["itinerary"]]
        day_objs = enforce_zero_repetition(
            day_objs,
            destination=current_plan.destination,
            currency=curr,
            base_lat=base_lat,
            base_lng=base_lng,
            available_catalog=catalog
        )
        budget_obj = BudgetBreakdown(**updated_plan_dict["budget_breakdown"]) if updated_plan_dict.get("budget_breakdown") else None
        day_objs = reconcile_activity_costs(day_objs, budget_obj)
        dining_objs = [RestaurantRecommendation(**r) for r in updated_plan_dict.get("dining", [])]

        audit = build_execution_audit(
            day_objs,
            budget_obj,
            dining_objs,
            curr,
            llm_tracker["count"]
        )
        updated_plan_dict["itinerary"] = [d.model_dump() for d in day_objs]
        updated_plan_dict["execution_mode"] = audit["execution_mode"]
        updated_plan_dict["guardrail_report"] = audit["guardrail_report"]
        updated_plan_dict["center_coords"] = [base_lat, base_lng] if is_valid_coord_pair(base_lat, base_lng) else current_plan.center_coords
        updated_plan_dict["extra_landmarks"] = current_plan.extra_landmarks

        await _log("itinerary_orchestrator", "Refinement complete! Itinerary updated.", "completed")
        return TravelPlanResponse(**updated_plan_dict)

orchestrator = MultiAgentOrchestrator()
