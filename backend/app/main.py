import json
import os
import asyncio
import logging
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, Response
from app.config import settings
from app.schemas.travel import TravelRequest, TravelPlanResponse, RefineRequest
from app.agents.orchestrator import orchestrator
from app.services.pdf_service import generate_markdown_plan

logger = logging.getLogger("main")

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)

_default_origins = "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173"
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", _default_origins).split(",")
    if origin.strip()
]

# Enable CORS cleanly for local React frontend & configured origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"status": "ok", "app": settings.PROJECT_NAME, "version": "1.0.0"}

@app.post(f"{settings.API_V1_STR}/plan", response_model=TravelPlanResponse)
async def create_travel_plan(request: TravelRequest):
    try:
        plan = await orchestrator.generate_trip_plan(request)
        return plan
    except Exception:
        logger.exception("Error generating travel plan")
        raise HTTPException(status_code=500, detail="Unable to generate travel plan right now. Please try again.")

@app.post(f"{settings.API_V1_STR}/plan/stream")
async def create_travel_plan_stream(request: TravelRequest, http_request: Request):
    """
    Streams Server-Sent Events (SSE) detailing each agent's execution log in real-time,
    canceling cleanly if the client disconnects.
    """
    async def event_generator():
        queue: asyncio.Queue = asyncio.Queue()

        async def log_cb(agent_id: str, message: str, status: str):
            await queue.put({
                "type": "log",
                "data": {
                    "agent_id": agent_id,
                    "message": message,
                    "status": status
                }
            })

        async def run_pipeline():
            try:
                plan = await orchestrator.generate_trip_plan(request, log_callback=log_cb)
                await queue.put({
                    "type": "result",
                    "data": plan.model_dump()
                })
            except asyncio.CancelledError:
                raise
            except Exception:
                logger.exception("Error inside streaming generation pipeline")
                await queue.put({
                    "type": "error",
                    "data": {"message": "Unable to generate itinerary right now. Please try again."}
                })

        pipeline_task = asyncio.create_task(run_pipeline())
        try:
            while True:
                if await http_request.is_disconnected():
                    pipeline_task.cancel()
                    break
                try:
                    item = await asyncio.wait_for(queue.get(), timeout=0.5)
                except asyncio.TimeoutError:
                    if pipeline_task.done() and queue.empty():
                        break
                    continue

                yield f"data: {json.dumps(item)}\n\n"
                if item["type"] in ["result", "error"]:
                    break
        finally:
            if not pipeline_task.done():
                pipeline_task.cancel()

    return StreamingResponse(event_generator(), media_type="text/event-stream")

@app.post(f"{settings.API_V1_STR}/plan/refine", response_model=TravelPlanResponse)
async def refine_travel_plan(refine_req: RefineRequest):
    try:
        updated_plan = await orchestrator.refine_trip_plan(refine_req)
        return updated_plan
    except Exception:
        logger.exception("Error refining travel plan")
        raise HTTPException(status_code=500, detail="Unable to refine itinerary right now. Please try again.")

@app.post(f"{settings.API_V1_STR}/export/markdown")
async def export_markdown(plan: TravelPlanResponse):
    md_content = generate_markdown_plan(plan)
    headers = {
        'Content-Disposition': f'attachment; filename="{plan.destination.lower()}_itinerary.md"'
    }
    return Response(content=md_content, media_type="text/markdown", headers=headers)

@app.get(f"{settings.API_V1_STR}/presets")
def get_preset_trips():
    return [
        {
            "title": "5 Days in Tokyo, Japan",
            "destination": "Tokyo, Japan",
            "destination_lat": 35.6762,
            "destination_lng": 139.6503,
            "destination_country": "Japan",
            "destination_timezone": "Asia/Tokyo",
            "duration_days": 5,
            "target_budget": 50000.0,
            "currency": "INR",
            "travel_style": "Budget",
            "budget": "Budget",
            "companions": "Couple",
            "interests": ["Food", "History", "Nature"],
            "dietary_restrictions": ["Vegetarian"]
        },
        {
            "title": "5 Days in Istanbul, Turkey",
            "destination": "Istanbul, Turkey",
            "destination_lat": 41.0082,
            "destination_lng": 28.9784,
            "destination_country": "Turkey",
            "destination_timezone": "Europe/Istanbul",
            "duration_days": 5,
            "target_budget": 75000.0,
            "currency": "INR",
            "travel_style": "Moderate",
            "budget": "Moderate",
            "companions": "Couple",
            "interests": ["History", "Architecture", "Food", "Scenic Waterways"],
            "dietary_restrictions": []
        },
        {
            "title": "5 Days in Paris, France",
            "destination": "Paris, France",
            "destination_lat": 48.8566,
            "destination_lng": 2.3522,
            "destination_country": "France",
            "destination_timezone": "Europe/Paris",
            "duration_days": 5,
            "target_budget": 200000.0,
            "currency": "INR",
            "travel_style": "Luxury",
            "budget": "Luxury",
            "companions": "Couple",
            "interests": ["Art", "History", "Food", "Architecture"],
            "dietary_restrictions": []
        },
        {
            "title": "6 Days in Bali, Indonesia",
            "destination": "Bali, Indonesia",
            "destination_lat": -8.4095,
            "destination_lng": 115.1889,
            "destination_country": "Indonesia",
            "destination_timezone": "Asia/Makassar",
            "duration_days": 6,
            "target_budget": 30000.0,
            "currency": "INR",
            "travel_style": "Budget",
            "budget": "Budget",
            "companions": "Solo",
            "interests": ["Nature", "Wellness", "Culture"],
            "dietary_restrictions": ["Vegan"]
        }
    ]
