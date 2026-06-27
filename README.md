# SentinelCV - Intelligent Perimeter Breach System

A real-time security surveillance pipeline that ingests video, detects objects (people, bags), tracks them, and triggers alerts based on configurable zones (restricted entry, loitering, abandoned objects).

## Tech Stack
* YOLOv8 (Object Detection)
* ByteTrack (Multi-Object Tracking)
* OpenCV (Zone Logic Engine)
* FastAPI (Backend, MJPEG Stream, WebSocket)
* Next.js (Dashboard UI)

## Modules
1. **Video Source**: Asynchronous frame ingestion.
2. **Detector**: YOLOv8n object detection.
3. **Tracker**: ByteTrack persistent ID assignment.
4. **Zone Engine**: Polygon-based logic (Breach, Loiter, Abandoned Object).
5. **Alert Manager & API**: SQLite persistence, WebSocket push, MJPEG streaming.
6. **Dashboard**: Live monitor, Zone Editor, Alert History, Analytics.

## Setup
Please use the `cv` conda environment as specified:
```bash
conda activate cv
pip install -r requirements.txt
```
