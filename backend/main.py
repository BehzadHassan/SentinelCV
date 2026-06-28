import os
import json
import asyncio
import shutil
import uuid
import cv2
import time
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, UploadFile, File, Response
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any

from backend.database import SessionLocal, Alert
from backend.video_source import VideoSource
from backend.tracker import Tracker
from backend.zone_engine import ZoneEngine
from backend.annotator import Annotator
from backend.alert_manager import AlertManager, manager
from backend.streamer import streamer

CONFIG_FILE = "backend/zones/config.json"

# Global state
vs = None
tracker = None
zone_engine = None
annotator = None
alert_manager = None
system_stats = {"tracks": 0, "alerts_today": 0}

@asynccontextmanager
async def lifespan(app: FastAPI):
    global vs, tracker, zone_engine, annotator, alert_manager
    
    # Initialize modules
    print("Initializing components...")
    
    # Load zones
    zones = []
    if os.path.exists(CONFIG_FILE):
        with open(CONFIG_FILE, 'r') as f:
            try:
                zones = json.load(f)
            except:
                pass
                
    zone_engine = ZoneEngine(zones)
    annotator = Annotator()
    alert_manager = AlertManager()
    
    # We use 0 (webcam) or a test video file if available.
    # For now, default to webcam. The user can change this in the code if needed.
    video_source_path = os.environ.get("VIDEO_SOURCE", 0)
    try:
        vs = VideoSource(video_source_path).start()
    except Exception as e:
        print(f"Warning: Could not start video source: {e}")
        vs = None
        
    tracker = Tracker()

    # Start processing loop in background
    task = asyncio.create_task(processing_loop())
    
    yield
    
    # Shutdown
    if vs:
        vs.stop()
    task.cancel()

async def processing_loop():
    global system_stats
    # Keep track of active alerts to pass to annotator
    active_alerts = []
    
    frame_count = 0
    start_time = time.time()
    current_fps = 0.0
    
    while True:
        if not vs:
            await asyncio.sleep(1)
            continue
            
        frame = vs.read()
        if frame is None:
            await asyncio.sleep(0.01)
            continue
            
        # 1. Tracking
        try:
            tracks = await asyncio.to_thread(tracker.track, frame.copy())
            system_stats["tracks"] = len(tracks)
            
            # 2. Zone Engine
            alerts = zone_engine.process(tracks, frame)
            
            # Keep recent alerts for annotation (fade out after 3 seconds)
            # For simplicity, we just use the current frame's alerts
            active_alerts = alerts
            
            # 3. Alert Manager (dedup, DB, WS)
            if alerts:
                processed = await alert_manager.process_alerts(alerts, frame)
                system_stats["alerts_today"] += len(processed)
                
            # 4. Annotator
            class_names = tracker.names if tracker else None
            annotated_frame = annotator.annotate(frame, tracks, zone_engine.zones, active_alerts, current_fps, class_names=class_names)
            
            # 5. Streamer
            streamer.update_frame(annotated_frame)
            
            # Calculate FPS
            frame_count += 1
            elapsed = time.time() - start_time
            if elapsed >= 1.0:
                current_fps = round(frame_count / elapsed, 1)
                system_stats["fps"] = current_fps
                frame_count = 0
                start_time = time.time()
                
        except Exception as e:
            print(f"Error in processing pipeline: {e}")
            
        # Yield to event loop
        await asyncio.sleep(0.001)

app = FastAPI(lifespan=lifespan)

# CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ZoneModel(BaseModel):
    name: str
    type: str
    polygon: List[List[int]]
    threshold: int = 30

@app.get("/current-frame")
def get_current_frame():
    global vs
    if vs:
        frame = vs.read()
        if frame is not None:
            ret, buffer = cv2.imencode('.jpg', frame)
            if ret:
                return Response(content=buffer.tobytes(), media_type="image/jpeg")
    return {"error": "No frame available"}

@app.get("/stream")
async def video_stream():
    return StreamingResponse(streamer.generate(), media_type="multipart/x-mixed-replace; boundary=frame")

@app.get("/raw-stream")
async def raw_video_stream():
    """Raw stream directly from camera - no processing, for debugging."""
    async def raw_generate():
        while True:
            if not vs:
                await asyncio.sleep(1)
                continue
            frame = vs.read()
            if frame is None:
                await asyncio.sleep(0.05)
                continue
            ret, buffer = cv2.imencode('.jpg', frame)
            if ret:
                yield (b'--frame\r\n'
                       b'Content-Type: image/jpeg\r\n\r\n' + buffer.tobytes() + b'\r\n')
            await asyncio.sleep(1/25.0)
    return StreamingResponse(raw_generate(), media_type="multipart/x-mixed-replace; boundary=frame")

@app.websocket("/ws/alerts")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # Just keep the connection open
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)

class SourceModel(BaseModel):
    path: str

@app.get("/source")
def get_source():
    path = str(vs.source) if vs else "0"
    return {"path": path}

@app.post("/source")
def update_source(source: SourceModel):
    global vs, tracker, zone_engine, alert_manager
    try:
        if vs:
            vs.stop()
            
        src = int(source.path) if source.path.isdigit() else source.path
        vs = VideoSource(src).start()
        
        # Reset state
        tracker = Tracker()
        zone_engine.loiter_timers.clear()
        alert_manager.last_alerts.clear()
        
        return {"status": "success", "source": source.path}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.post("/upload-video")
async def upload_video(file: UploadFile = File(...)):
    global vs, tracker, zone_engine, alert_manager
    try:
        os.makedirs("uploads", exist_ok=True)
        filename = f"uploads/{uuid.uuid4()}_{file.filename}"
        with open(filename, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        if vs:
            vs.stop()
            
        vs = VideoSource(filename).start()
        
        # Reset state
        tracker = Tracker()
        zone_engine.loiter_timers.clear()
        alert_manager.last_alerts.clear()
        
        return {"status": "success", "source": filename}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.get("/zones")
def get_zones():
    return zone_engine.zones

@app.post("/zones")
def update_zones(zones: List[ZoneModel]):
    zone_dicts = [z.model_dump() for z in zones]
    zone_engine.update_zones(zone_dicts)
    
    # Save to disk
    os.makedirs(os.path.dirname(CONFIG_FILE), exist_ok=True)
    with open(CONFIG_FILE, 'w') as f:
        json.dump(zone_dicts, f)
        
    return {"status": "success"}

@app.get("/alerts")
def get_alerts(limit: int = 50):
    db = SessionLocal()
    alerts = db.query(Alert).order_by(Alert.timestamp.desc()).limit(limit).all()
    db.close()
    return alerts

@app.get("/alerts/{alert_id}/snapshot")
def get_snapshot(alert_id: int):
    db = SessionLocal()
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    db.close()
    
    if alert and os.path.exists(alert.snapshot_path):
        return FileResponse(alert.snapshot_path)
    return {"error": "Not found"}

@app.get("/stats")
def get_stats():
    return system_stats
