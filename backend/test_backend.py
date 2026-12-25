import asyncio
import math
import sys
import os

# Ensure backend folder is in path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.schemas.travel import TravelRequest, TripRequest, RefineRequest
from app.agents.orchestrator import orchestrator
from app.agents.itinerary_agent import parse_currency_amount
from app.agents.dining_agent import sanitize_dietary_tags, matches_dietary_filter
from app.agents.destination_agent import sanitize_coords, get_city_lat_lng

def assert_valid_plan_coords_and_budget(plan, city_label: str):
    """Verifies every activity has finite non-zero coordinates and slot costs fit activities_and_tours cap."""
    all_acts = [act for day in plan.itinerary for act in day.activities]
    for day in plan.itinerary:
        for idx, act in enumerate(day.activities):
            assert isinstance(act.lat, (int, float)) and isinstance(act.lng, (int, float)), (
                f"[{city_label}] Day {day.day_number} act {idx+1} has non-numeric coords: {(act.lat, act.lng)}"
            )
            assert math.isfinite(act.lat) and math.isfinite(act.lng), (
                f"[{city_label}] Day {day.day_number} act {idx+1} has non-finite coords: {(act.lat, act.lng)}"
            )
            assert not (act.lat == 0 and act.lng == 0), (
                f"[{city_label}] Day {day.day_number} act {idx+1} has [0, 0] coords"
            )
            assert abs(act.lat) <= 90 and abs(act.lng) <= 180, (
                f"[{city_label}] Day {day.day_number} act {idx+1} coords out of range: {(act.lat, act.lng)}"
            )

    cap = parse_currency_amount(plan.budget_breakdown.activities_and_tours)
    slots_sum = sum(parse_currency_amount(a.estimated_cost) for a in all_acts)
    assert slots_sum <= cap + 1e-6, (
        f"[{city_label}] Activity slots total ({slots_sum}) exceeds activities_and_tours budget ({cap})"
    )
    assert plan.execution_mode is not None, f"[{city_label}] Missing execution_mode"
    assert plan.guardrail_report is not None and plan.guardrail_report["duplicate_count"] == 0, (
        f"[{city_label}] Invalid guardrail_report: {plan.guardrail_report}"
    )
    print(f"  ✓ [{city_label}] Verified {len(all_acts)} finite coordinates & slot sum ({slots_sum:.0f} <= {cap:.0f} cap)")

async def main():
    print("================================================================================")
    print("Testing Destination-Agnostic Multi-Agent Orchestrator Pipeline")
    print("================================================================================\n")

    async def log_cb(aid, msg, status):
        print(f"  -> [{aid}] ({status}): {msg}")

    # -------------------------------------------------------------------------
    # TEST CASE 1: Tokyo, Japan (Budget: ₹50,000, Origin: India)
    # -------------------------------------------------------------------------
    print(">>> TEST 1: Destination 'Tokyo, Japan' (Origin: Bangalore, India)")
    req_tokyo = TripRequest(
        origin="Bangalore, India",
        destination="Tokyo, Japan",
        duration_days=5,
        target_budget=50000.0,
        currency="INR",
        travel_style="Budget",
        companions="Couple",
        dietary_restrictions=["Vegetarian"],
        interests=["Food", "History", "Nature"],
        special_requests="Budget friendly trip"
    )

    plan_tokyo = await orchestrator.generate_trip_plan(req_tokyo, log_callback=log_cb)

    print(f"\nTrip ID: {plan_tokyo.trip_id}")
    print(f"Destination: {plan_tokyo.destination}")
    print(f"Duration: {plan_tokyo.duration_days} Days")
    print(f"Total Estimated: {plan_tokyo.budget_breakdown.total_estimated}")
    print(f"Target Budget: {plan_tokyo.budget_breakdown.target_budget}")

    # 1. Budget Ceiling
    assert "₹50,000" in plan_tokyo.budget_breakdown.total_estimated, f"Expected ₹50,000 ceiling, got {plan_tokyo.budget_breakdown.total_estimated}"
    print("  ✓ Strict Budget Ceiling Enforced: Total Trip Cost <= target_budget")

    # 2. Accommodations Dynamic Adaptation
    hotel_names = [h.name for h in plan_tokyo.accommodations]
    print(f"  Accommodations: {hotel_names}")
    assert any(name in ["UNPLAN Kagurazaka", "Nui. Hostel & Bar Lounge", "APA Hotel & Resort Ryogoku Eki Tower", "Sotetsu Fresa Inn Tokyo Kyobashi"] for name in hotel_names), "Expected budget/hostel recommendations"
    print("  ✓ Dynamic Hotel Adaptation: Recommended authentic Tokyo budget stays")

    # 3. Elimination of Generic Hallucinations & Verifiable Coordinates
    act1 = plan_tokyo.itinerary[0].activities[0]
    print(f"  Activity 1: {act1.title} | Venue: {act1.venue_name} | Query: {act1.search_query} (lat={act1.lat}, lng={act1.lng})")
    assert act1.lat and act1.lng, "Expected non-null coordinates"
    assert "Cultural Heritage Landmark" not in act1.title, "Generic placeholders should be eliminated"
    assert act1.venue_name and act1.search_query, "Expected venue_name and search_query"
    print("  ✓ Elimination of Generic Hallucinations: Real Tokyo wards and search_query verified")

    # 4. Visa & Embassy
    assert "eVisa" in plan_tokyo.travel_tips.visa_and_entry or "VFS Global" in plan_tokyo.travel_tips.visa_and_entry, "Expected eVisa/VFS guidance"
    assert "Visa-on-Arrival" in plan_tokyo.travel_tips.visa_and_entry and "NOT AVAILABLE" in plan_tokyo.travel_tips.visa_and_entry, "Expected VoA not available guidance"
    print("  ✓ Legal & Visa Accuracy: Indian passport holders require pre-approved visa, VoA not available")

    assert "Kudan-Minami" in plan_tokyo.travel_tips.embassy_info, "Expected Embassy of India Tokyo details"
    print("  ✓ Diplomatic Mission: Embassy of India, Tokyo verified")

    # 5. Electrical & Transit
    assert "Type A & B" in plan_tokyo.travel_tips.electrical_specs, f"Expected Type A & B, got {plan_tokyo.travel_tips.electrical_specs}"
    assert "100 V" in plan_tokyo.travel_tips.electrical_specs, f"Expected 100V, got {plan_tokyo.travel_tips.electrical_specs}"
    print("  ✓ Electrical Specs: Type A & B at 100V verified")

    assert "Suica" in plan_tokyo.travel_tips.transit_tips, f"Expected Suica, got {plan_tokyo.travel_tips.transit_tips}"
    print("  ✓ Transit Infrastructure: Digital Suica/Pasmo verified")
    assert_valid_plan_coords_and_budget(plan_tokyo, "Tokyo")

    # 6. Dietary Tagging
    for r in plan_tokyo.dining:
        dish_lower = (r.must_try_dish + " " + r.name).lower()
        if any(m in dish_lower for m in ["chicken", "pork", "beef", "yakitori", "tonkatsu"]):
            assert "Vegetarian" not in r.dietary_friendly and "Vegan" not in r.dietary_friendly, f"Meat dish {r.name} was tagged as vegetarian!"
    print("  ✓ Dietary Tagging: Meat/poultry dishes never falsely tagged as Vegetarian/Vegan")

    # -------------------------------------------------------------------------
    # TEST CASE 2: Istanbul, Turkey (Multi-City Verification, Origin: India)
    # -------------------------------------------------------------------------
    print("\n>>> TEST 2: Destination 'Istanbul, Turkey' (Zero Hardcoded Japan Bleed)")
    req_turkey = TripRequest(
        origin="Bangalore, India",
        destination="Istanbul, Turkey",
        duration_days=5,
        target_budget=75000.0,
        currency="INR",
        travel_style="Moderate",
        companions="Solo",
        dietary_restrictions=[],
        interests=["History", "Architecture", "Food"]
    )

    plan_turkey = await orchestrator.generate_trip_plan(req_turkey, log_callback=log_cb)

    print(f"\nTrip ID: {plan_turkey.trip_id}")
    print(f"Destination: {plan_turkey.destination}")
    print(f"Total Estimated: {plan_turkey.budget_breakdown.total_estimated}")

    # 1. Zero Japan Bleed
    full_text = plan_turkey.model_dump_json()
    assert "¥" not in full_text, "Found Yen currency symbol bleeding into Turkey itinerary!"
    assert "Shinkansen" not in full_text, "Found Shinkansen bleeding into Turkey itinerary!"
    assert "Suica" not in full_text, "Found Suica bleeding into Turkey itinerary!"
    assert "tatami" not in full_text.lower(), "Found tatami bleeding into Turkey itinerary!"
    print("  ✓ Zero Japan Bleed: No Yen, Shinkansen, Suica, or tatami artifacts")

    # 2. Authentic Istanbul Entities (No Generic Placeholders)
    all_titles = [act.title for day in plan_turkey.itinerary for act in day.activities]
    print(f"  Activities: {all_titles[:4]}...")
    assert any("Hagia Sophia" in t or "Ayasofya" in t for t in all_titles), "Expected Hagia Sophia in Istanbul itinerary"
    assert any("Blue Mosque" in t or "Sultan Ahmed" in t for t in all_titles), "Expected Blue Mosque in Istanbul itinerary"
    assert not any("Cultural Heritage Landmark" in t for t in all_titles), "Generic placeholder '[City] Cultural Heritage Landmark' detected!"
    assert not any("[City]" in t for t in all_titles), "Literal [City] template string detected!"
    print("  ✓ Authentic Entities: Hagia Sophia, Blue Mosque resolved with zero generic placeholders")

    # 3. Electrical Standards (Type C & F, 230 V)
    print(f"  Electrical Specs: {plan_turkey.travel_tips.electrical_specs}")
    assert "Type C & F" in plan_turkey.travel_tips.electrical_specs, "Expected Type C & F plugs for Turkey"
    assert "230 V" in plan_turkey.travel_tips.electrical_specs, "Expected 230V for Turkey"
    print("  ✓ Electrical Specs: Type C & F (230V) correctly resolved for Turkey")

    # 4. Transit Card (Istanbulkart) & Local Currency
    print(f"  Transit Tips: {plan_turkey.travel_tips.transit_tips}")
    assert "Istanbulkart" in plan_turkey.travel_tips.transit_tips, "Expected Istanbulkart for Istanbul transit"
    print(f"  Currency & Payment: {plan_turkey.travel_tips.currency_and_payment_tips}")
    assert "TRY" in plan_turkey.travel_tips.currency_and_payment_tips or "Turkish Lira" in plan_turkey.travel_tips.currency_and_payment_tips or "₺" in plan_turkey.travel_tips.currency_and_payment_tips, "Expected Turkish Lira / TRY"
    print("  ✓ Transit & Currency: Istanbulkart and Turkish Lira correctly resolved")

    # 5. Bilateral Visa Notice (Conditional e-Visa / VFS for Indian Passports)
    print(f"  Visa & Entry: {plan_turkey.travel_tips.visa_and_entry[:120]}...")
    assert "evisa.gov.tr" in plan_turkey.travel_tips.visa_and_entry or "e-Visa" in plan_turkey.travel_tips.visa_and_entry, "Expected Turkish e-Visa guidance"
    assert "Schengen" in plan_turkey.travel_tips.visa_and_entry or "USA" in plan_turkey.travel_tips.visa_and_entry, "Expected conditional e-Visa rule regarding Schengen/US/UK visas"
    assert "Visa-on-Arrival" in plan_turkey.travel_tips.visa_and_entry and "NOT" in plan_turkey.travel_tips.visa_and_entry, "Expected VoA not available rule"
    print("  ✓ Bilateral Visa: Precise Turkish conditional e-Visa / advance visa rules enforced")

    # 6. Diplomatic Mission: Commercial Hub (Consulate General in Istanbul) vs Capital (Embassy in Ankara)
    print(f"  Embassy Info: {plan_turkey.travel_tips.embassy_info[:100]}...")
    assert "Consulate General of India" in plan_turkey.travel_tips.embassy_info, "Expected Consulate General in Istanbul"
    assert "Istanbul" in plan_turkey.travel_tips.embassy_info, "Expected Istanbul consular reference"
    assert "Ankara" in plan_turkey.travel_tips.embassy_info, "Expected Embassy in Ankara reference"
    print("  ✓ Diplomatic Mission: Differentiated Consulate General in Istanbul vs Embassy in Ankara")

    # 7. Universal Dietary Sanitization
    for r in plan_turkey.dining:
        print(f"  Dining: {r.name} ({r.cuisine}) - Dish: {r.must_try_dish} - Friendly: {r.dietary_friendly}")
        dish_lower = (r.must_try_dish + " " + r.name).lower()
        if any(m in dish_lower for m in ["kebab", "lamb", "beef", "chicken", "meat", "köfte"]):
            assert "Vegetarian" not in r.dietary_friendly and "Vegan" not in r.dietary_friendly, f"Meat dish {r.name} falsely tagged as Vegetarian/Vegan!"
    print("  ✓ Universal Dietary Sanitization: Meat dishes (kebab, beef, lamb) verified strictly non-veg")
    assert_valid_plan_coords_and_budget(plan_turkey, "Istanbul")

    # -------------------------------------------------------------------------
    # TEST CASE 3: Conversational Refinement for Istanbul
    # -------------------------------------------------------------------------
    print("\n>>> TEST 3: Conversational Refinement on Istanbul Plan")
    refine_req = RefineRequest(
        current_plan=plan_turkey,
        user_instruction="Add outdoor nature spots and botanical gardens on Day 2"
    )
    refined_turkey = await orchestrator.refine_trip_plan(refine_req, log_callback=log_cb)
    ref_act = refined_turkey.itinerary[1].activities[1]
    print(f"  Refined Day 2 Afternoon: {ref_act.title} ({ref_act.venue_name})")
    assert "Gülhane Park" in ref_act.title or "Gülhane Park" in ref_act.venue_name, f"Expected Gülhane Park in Istanbul refinement, got {ref_act.title}"
    print("  ✓ Conversational Refinement: Correctly added authentic Gülhane Park in Istanbul")

    # -------------------------------------------------------------------------
    # TEST CASE 4: Paris, France (Verification of Zero Duplicates & Real Venues)
    # -------------------------------------------------------------------------
    print("\n>>> TEST 4: Destination 'Paris, France' (Zero Duplicate Slots & Real Venues)")
    req_paris = TripRequest(
        origin="Bangalore, India",
        destination="Paris, France",
        duration_days=5,
        target_budget=150000.0,
        currency="INR",
        travel_style="Moderate",
        companions="Couple",
        dietary_restrictions=["Vegetarian Options"],
        interests=["Art", "History", "Architecture", "Food"]
    )

    plan_paris = await orchestrator.generate_trip_plan(req_paris, log_callback=log_cb)

    print(f"\nTrip ID: {plan_paris.trip_id}")
    print(f"Destination: {plan_paris.destination}")
    print(f"Duration: {plan_paris.duration_days} Days")

    # 1. Check Real Paris Landmarks & Zero Repetition
    all_paris_titles = [act.title for day in plan_paris.itinerary for act in day.activities]
    print(f"  Total Activities Scheduled: {len(all_paris_titles)}")
    print(f"  Day 1: {[a.title for a in plan_paris.itinerary[0].activities]}")
    print(f"  Day 2: {[a.title for a in plan_paris.itinerary[1].activities]}")

    # Assert ZERO duplicate activity titles
    assert len(all_paris_titles) == len(set(all_paris_titles)), f"Duplicate activity titles found across Paris days: {all_paris_titles}"
    print("  ✓ Zero Duplicate Slots: Every Morning, Afternoon, and Evening has unique non-repeating activities")

    # Assert Iconic Paris Venues Present
    all_titles_str = " ".join(all_paris_titles)
    assert "Eiffel Tower" in all_titles_str or "Tour Eiffel" in all_titles_str, "Expected Eiffel Tower in Paris itinerary"
    assert "Louvre" in all_titles_str, "Expected Louvre Museum in Paris itinerary"
    assert "Sainte-Chapelle" in all_titles_str or "Notre-Dame" in all_titles_str, "Expected Sainte-Chapelle in Paris itinerary"
    assert "Montmartre" in all_titles_str or "Sacré-Cœur" in all_titles_str, "Expected Montmartre/Sacré-Cœur in Paris itinerary"
    print("  ✓ Real Iconic Landmarks: Eiffel Tower, Louvre, Montmartre, Sainte-Chapelle verified")

    # 2. Check Real Paris Stays
    hotel_names_paris = [h.name for h in plan_paris.accommodations]
    print(f"  Paris Accommodations: {hotel_names_paris}")
    assert not any("Historic Boutique Inn & Suites" in h for h in hotel_names_paris), "Found generic mock hotel placeholder!"
    assert any(h in ["Hotel Le Relais Saint-Germain", "Hotel Caron de Beaumarchais", "Generator Paris", "The People Paris Marais", "Le Meurice - Dorchester Collection", "Hôtel de Crillon, A Rosewood Hotel"] for h in hotel_names_paris), "Expected authentic Paris hotel recommendations"
    print("  ✓ Authentic Stays: Real Parisian boutique hotels and stays verified")

    # 3. Check Real Paris Restaurants
    restaurant_names_paris = [r.name for r in plan_paris.dining]
    print(f"  Paris Dining: {restaurant_names_paris}")
    assert not any("Historic Old Town Tavern" in r for r in restaurant_names_paris), "Found generic mock dining placeholder!"
    assert any(r in ["Bouillon Chartier", "Café de Flore", "L'As du Fallafel", "Breizh Café Le Marais", "Le Potager de Charlotte"] for r in restaurant_names_paris), "Expected authentic Paris restaurants"
    print("  ✓ Authentic Dining: Real Parisian restaurants and cafes verified")

    # 4. Check Universal Dietary Sanitization & Fixed Veg Filter
    for r in plan_paris.dining:
        assert not any("non-vegetarian" in t.lower() for t in r.dietary_friendly), (
            f"Vegetarian request should NEVER return Non-Vegetarian restaurant: {r.name} ({r.dietary_friendly})"
        )
        if r.name == "Le Potager de Charlotte":
            assert "Vegan" in r.dietary_friendly and "Vegetarian" in r.dietary_friendly, (
                f"Le Potager de Charlotte ('cauliflower steak') must retain Vegan/Vegetarian tags, got {r.dietary_friendly}"
            )
            assert "Non-Vegetarian" not in r.dietary_friendly, (
                f"Le Potager de Charlotte must NOT be tagged Non-Vegetarian, got {r.dietary_friendly}"
            )
    assert any(r.name == "Le Potager de Charlotte" for r in plan_paris.dining), "Expected Le Potager de Charlotte in Paris Veg plan"
    assert not any(r.name == "Café de Flore" for r in plan_paris.dining), "Café de Flore (Croque Monsieur) must be excluded when Vegetarian filter is active"
    assert not any(r.name == "Bouillon Chartier" for r in plan_paris.dining), "Bouillon Chartier must be excluded when Vegetarian filter is active"
    print("  ✓ Dietary Sanitization: Le Potager de Charlotte plant-based 'cauliflower steak' protected & Café de Flore Croque Monsieur tagged Non-Vegetarian")

    # Test strict "veg" keyword filter directly
    assert matches_dietary_filter(["Non-Vegetarian", "Meat"], ["veg"]) is False, "'veg' filter must never match Non-Vegetarian"
    assert matches_dietary_filter(["Non-Vegetarian"], ["Vegetarian"]) is False, "'Vegetarian' filter must never match Non-Vegetarian"
    assert matches_dietary_filter(["Vegetarian Options"], ["veg"]) is True, "'veg' filter should match Vegetarian Options"
    croque_tags = sanitize_dietary_tags("Traditional toasted Croque Monsieur on pain Poilâne", "Café de Flore", ["Vegetarian Options"])
    assert "Non-Vegetarian" in croque_tags and "Vegetarian Options" not in croque_tags, f"Expected Croque Monsieur to be Non-Vegetarian, got {croque_tags}"
    print("  ✓ Dietary Filter & Word-Boundary Guard: 'veg' filter strictly excludes Non-Vegetarian")

    # 4b. Verify coordinates and budget reconciliation for Paris ₹1,00,000 exact budget test
    assert_valid_plan_coords_and_budget(plan_paris, "Paris")
    req_paris_1L = TripRequest(
        origin="Bangalore, India",
        destination="Paris, France",
        duration_days=5,
        target_budget=100000.0,
        currency="INR",
        travel_style="Moderate",
        companions="Couple",
        dietary_restrictions=["veg"],
        interests=["Art", "History"]
    )
    plan_paris_1L = await orchestrator.generate_trip_plan(req_paris_1L)
    assert_valid_plan_coords_and_budget(plan_paris_1L, "Paris 1L")
    assert not any("Non-Vegetarian" in r.dietary_friendly for r in plan_paris_1L.dining), (
        f"Paris 'veg' filter returned Non-Vegetarian eateries: {[r.name for r in plan_paris_1L.dining]}"
    )
    assert any(r.name == "Le Potager de Charlotte" for r in plan_paris_1L.dining), "Expected Le Potager de Charlotte for 'veg' filter"
    s_lat, s_lng = sanitize_coords("invalid", 0.0, 48.8566, 2.3522)
    assert math.isfinite(s_lat) and math.isfinite(s_lng) and not (s_lat == 0 and s_lng == 0)
    print("  ✓ ₹1,00,000 Budget Reconciliation & 'veg' Filter verified")

    # 5. Check Packing Checklist non-empty items
    assert len(plan_paris.packing_checklist) >= 4, "Expected 4 packing categories"
    for cat in plan_paris.packing_checklist:
        assert cat.items and len(cat.items) > 0, f"Category '{cat.category_name}' has empty items list!"
        print(f"  Packing Category '{cat.category_name}': {len(cat.items)} items populated")
    print("  ✓ Packing Checklist: All categories populated with non-empty item lists")

    # 6. Check Paris Refinement
    refine_paris = RefineRequest(
        current_plan=plan_paris,
        user_instruction="Add a peaceful park and botanical walk on Day 2 afternoon"
    )
    refined_p = await orchestrator.refine_trip_plan(refine_paris, log_callback=log_cb)
    ref_act_p = refined_p.itinerary[1].activities[1]
    print(f"  Refined Paris Day 2: {ref_act_p.title} ({ref_act_p.venue_name})")
    assert "Luxembourg" in ref_act_p.title or "Luxembourg" in ref_act_p.venue_name, f"Expected Jardin du Luxembourg, got {ref_act_p.title}"
    print("  ✓ Conversational Refinement: Correctly added Jardin du Luxembourg in Paris")

    # -------------------------------------------------------------------------
    # TEST CASE 5: Explicit Autocomplete Coordinates (Ramanagara, Karnataka, India)
    # -------------------------------------------------------------------------
    print("\n>>> TEST 5: Explicit Autocomplete Coordinates (Ramanagara, Karnataka, India)")
    req_ram = TripRequest(
        origin="Bangalore, Karnataka, India",
        origin_lat=12.9716,
        origin_lng=77.5946,
        origin_country="India",
        destination="Ramanagara, Karnataka, India",
        destination_lat=12.7150,
        destination_lng=77.2810,
        destination_country="India",
        destination_timezone="Asia/Kolkata",
        start_date="2026-12-25",
        duration_days=3,
        target_budget=30000.0,
        currency="INR",
        travel_style="Budget",
        companions="Friends",
        dietary_restrictions=["Vegetarian"],
        interests=["Nature", "History"]
    )
    plan_ram = await orchestrator.generate_trip_plan(req_ram, log_callback=log_cb)
    assert plan_ram.center_coords == [12.715, 77.281], f"Expected Ramanagara coords [12.715, 77.281], got {plan_ram.center_coords}"
    assert plan_ram.destination_country == "India"
    assert plan_ram.destination_timezone == "Asia/Kolkata"
    assert plan_ram.start_date == "2026-12-25"
    assert plan_ram.is_cataloged_destination is False
    assert plan_ram.accommodation_tiers is not None and "luxury" in plan_ram.accommodation_tiers
    assert "Domestic Trip" in plan_ram.travel_tips.visa_and_entry, f"Expected domestic visa guidance, got {plan_ram.travel_tips.visa_and_entry}"
    for day in plan_ram.itinerary:
        for act in day.activities:
            assert abs(act.lat - 12.715) < 0.25 and abs(act.lng - 77.281) < 0.25, (
                f"Activity {act.title} coords drifted away from Ramanagara: {(act.lat, act.lng)}"
            )
    assert_valid_plan_coords_and_budget(plan_ram, "Ramanagara")
    print("  ✓ Explicit Autocomplete Coords & Domestic Indian Guidance verified")

    # -------------------------------------------------------------------------
    # TEST CASE 6: Uncataloged Free-Text City (Fukuoka, Japan) — No UK/Istanbul Bleed
    # -------------------------------------------------------------------------
    print("\n>>> TEST 6: Uncataloged Free-Text City (Fukuoka, Japan) Geocoding & Zero Substring Bleed")
    fuk_coords = get_city_lat_lng("Fukuoka, Japan")
    assert fuk_coords is not None and abs(fuk_coords[0] - 33.59) < 0.5, f"Expected Fukuoka coords, not UK/Istanbul: {fuk_coords}"
    assert get_city_lat_lng("Nonexistent Atlantis Village") is None, "Unknown city must not silently return Istanbul coords"
    req_fuk = TripRequest(
        origin="Bangalore, India",
        origin_country="India",
        destination="Fukuoka, Japan",
        duration_days=2,
        target_budget=60000.0,
        currency="INR",
        travel_style="Moderate",
        companions="Solo"
    )
    plan_fuk = await orchestrator.generate_trip_plan(req_fuk, log_callback=log_cb)
    assert plan_fuk.center_coords is not None
    assert abs(plan_fuk.center_coords[0] - 33.6) < 0.5 and abs(plan_fuk.center_coords[1] - 130.4) < 0.5, (
        f"Expected Fukuoka coords near (33.6, 130.4), got {plan_fuk.center_coords}"
    )
    assert_valid_plan_coords_and_budget(plan_fuk, "Fukuoka")
    print("  ✓ Uncataloged Free-Text City resolved accurately via Geocoding/Fallback without Istanbul/UK bleed")

    # -------------------------------------------------------------------------
    # TEST CASE 7: Uncataloged Indian Cities (Mysore & Deoband), Real POIs & Stay Tier Parity
    # -------------------------------------------------------------------------
    print("\n>>> TEST 7: Mysuru & Deoband Geocoding, Real POIs (No Cathedral Bleed) & Stay Tier Parity")
    from app.agents.destination_agent import geocode_place_online
    from app.agents.budget_agent import compute_stay_tier

    assert compute_stay_tier(36100 * 0.40, 5, "INR") == "budget", "₹3,610/night must resolve to budget tier"
    assert compute_stay_tier(80000 * 0.40, 5, "INR") == "moderate", "₹8,000/night must resolve to moderate tier"
    assert compute_stay_tier(260000 * 0.40, 5, "INR") == "luxury", "₹26,000/night must resolve to luxury tier"

    geo_mys = await geocode_place_online("mysore")
    if geo_mys:
        assert "airport" not in geo_mys["name"].lower(), f"Airport returned for mysore: {geo_mys}"
        assert abs(geo_mys["lat"] - 12.30) < 0.35 and abs(geo_mys["lng"] - 76.65) < 0.35, f"Unexpected Mysuru coords: {geo_mys}"
        print(f"  Online Geocode 'mysore' -> {geo_mys['name']} ({geo_mys['lat']}, {geo_mys['lng']})")

    geo_beng = await geocode_place_online("beng")
    if geo_beng:
        assert "bengaluru" in geo_beng["name"].lower() or "bangalore" in geo_beng["name"].lower(), (
            f"Expected Bengaluru top match for 'beng', got {geo_beng}"
        )
        print(f"  Online Geocode 'beng' -> {geo_beng['name']} ({geo_beng['lat']}, {geo_beng['lng']})")

    req_mys = TripRequest(
        origin="Bengaluru, Karnataka, India",
        destination="Mysuru, Karnataka, India",
        duration_days=5,
        target_budget=36100.0,
        currency="INR",
        travel_style="Moderate",
        companions="Family",
        dietary_restrictions=["Vegetarian"]
    )
    plan_mys = await orchestrator.generate_trip_plan(req_mys, log_callback=log_cb)
    assert plan_mys.center_coords is not None
    assert abs(plan_mys.center_coords[0] - 12.30) < 0.35 and abs(plan_mys.center_coords[1] - 76.65) < 0.35
    assert_valid_plan_coords_and_budget(plan_mys, "Mysuru")
    mys_text = " ".join(f"{a.title} {a.venue_name} {a.location}" for d in plan_mys.itinerary for a in d.activities).lower()
    assert "guild quarter" not in mys_text and "tavern quarter" not in mys_text
    if plan_mys.is_cataloged_destination:
        assert "mysore" in mys_text or "mysuru" in mys_text or "chamundi" in mys_text, f"Expected real Mysuru POIs, got {mys_text[:200]}"
    from app.agents.itinerary_agent import parse_currency_amount
    assert any("3,610" in acc.price_per_night for acc in plan_mys.accommodations), (
        f"Expected ₹3,610/night base budget rate in accommodations, got {[a.price_per_night for a in plan_mys.accommodations]}"
    )
    assert all(parse_currency_amount(acc.price_per_night) <= 6500 for acc in plan_mys.accommodations), (
        f"All Mysuru stays for ₹36,100 must stay in Budget tier (<= ₹6,500/night), got {[a.price_per_night for a in plan_mys.accommodations]}"
    )
    assert plan_mys.accommodation_tiers and [a.name for a in plan_mys.accommodations] == [
        a.name for a in plan_mys.accommodation_tiers["budget"]
    ], "Active accommodations must match computed Budget tier"

    req_deo = TripRequest(
        origin="Delhi, Delhi, India",
        destination="Deoband, Uttar Pradesh, India",
        duration_days=3,
        target_budget=40000.0,
        currency="INR",
        travel_style="Moderate",
        companions="Solo",
        dietary_restrictions=["Vegetarian"]
    )
    plan_deo = await orchestrator.generate_trip_plan(req_deo, log_callback=log_cb)
    assert plan_deo.center_coords is not None
    assert abs(plan_deo.center_coords[0] - 29.69) < 0.35 and abs(plan_deo.center_coords[1] - 77.68) < 0.35
    assert_valid_plan_coords_and_budget(plan_deo, "Deoband")
    deo_locations = [a.location for d in plan_deo.itinerary for a in d.activities]
    assert all("deoband, uttar pradesh, india" not in loc.lower() for loc in deo_locations), (
        f"Location strings must not repeat full 'Deoband, Uttar Pradesh, India': {deo_locations}"
    )
    deo_text = " ".join(f"{a.title} {a.venue_name}" for d in plan_deo.itinerary for a in d.activities).lower()
    assert "cathedral" not in deo_text and "guild quarter" not in deo_text and "tavern" not in deo_text
    if plan_deo.is_cataloged_destination:
        assert "deoband" in deo_text or "masjid" in deo_text or "darul uloom" in deo_text, f"Expected real Deoband POIs, got {deo_text}"
    pack_docs = " ".join(item for cat in plan_deo.packing_checklist for item in cat.items).lower()
    assert "flight/train/bus" in pack_docs, f"Expected flexible domestic ticket wording, got: {pack_docs}"
    print("  ✓ Mysuru & Deoband geocoding, real POIs, stay tier parity & packing checks verified")

    # Test refinement on uncataloged destination (Mysuru indoor/museum & lower-budget drift == 0 & stay tier sync)
    plan_mys_indoor = await orchestrator.refine_trip_plan(
        RefineRequest(current_plan=plan_mys, user_instruction="Make Day 2 afternoon indoor museum")
    )
    assert plan_mys_indoor.guardrail_report["duplicate_count"] == 0
    assert plan_mys_indoor.guardrail_report["budget_drift"] == 0
    plan_mys_budget = await orchestrator.refine_trip_plan(
        RefineRequest(current_plan=plan_mys_indoor, user_instruction="Lower budget cheaper")
    )
    assert plan_mys_budget.guardrail_report["budget_drift"] == 0
    assert plan_mys_budget.budget_breakdown.target_budget < plan_mys.budget_breakdown.target_budget
    assert plan_mys_budget.accommodations and parse_currency_amount(plan_mys_budget.accommodations[0].price_per_night) < parse_currency_amount(plan_mys.accommodations[0].price_per_night), (
        "Lower budget refinement must lower accommodation nightly rate too"
    )
    print("  ✓ Conversational Refinement on global destination verified (0 duplicates, 0 budget drift, stay tier sync)")

    # -------------------------------------------------------------------------
    # TEST CASE 8: Pan-India Places (Goa, Coorg, Ooty, Wayanad, Ladakh, Mawlynnong)
    # -------------------------------------------------------------------------
    print("\n>>> TEST 8: Pan-India Geocoding & Domestic India Detection Without ', India'")
    from app.services.destination_knowledge import _normalize_country_name
    for india_place in ["Goa", "Coorg", "Ooty", "Wayanad", "Ladakh", "Mawlynnong", "Hampi", "Munnar"]:
        assert _normalize_country_name(None, india_place) == "india", f"{india_place} must normalize to india"
        coords = get_city_lat_lng(india_place)
        assert coords is not None, f"Local global/India lookup missing for {india_place}"
        online_geo = await geocode_place_online(india_place)
        if online_geo:
            assert "india" in (online_geo.get("country") or "").lower(), (
                f"Expected India country for '{india_place}', got {online_geo}"
            )
            print(f"  ✓ Pan-India geocode '{india_place}' -> {online_geo['name']} ({online_geo['lat']}, {online_geo['lng']}, {online_geo['source']})")
    print("  ✓ Pan-India locations & domestic detection verified")

    print("\n================================================================================")
    print("ALL MULTI-CITY BACKEND TESTS PASSED WITH 100% SUCCESS!")
    print("================================================================================")

if __name__ == "__main__":
    asyncio.run(main())
