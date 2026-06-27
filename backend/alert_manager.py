import time
import os
import cv2
import json
import asyncio
from datetime import datetime
from backend.database import SessionLocal, Alert
from fastapi import WebSocket

class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def broadcast(self, message: str):
        for connection in self.active_connections:
            try:
                await connection.send_text(message)
            except:
                pass

manager = ConnectionManager()

class AlertManager:
    def __init__(self, cooldown=10.0, alerts_dir="./alerts"):
        self.cooldown = cooldown
        self.alerts_dir = alerts_dir
        # (track_id, zone_name, type) -> last_alert_time
        self.last_alerts = {}
        
        if not os.path.exists(self.alerts_dir):
            os.makedirs(self.alerts_dir)

    async def process_alerts(self, alerts, frame):
        """
        Deduplicates, saves snapshot, writes to DB, and broadcasts.
        Returns the list of alerts that were actually processed (not deduplicated).
        """
        processed_alerts = []
        current_time = time.time()
        
        for alert in alerts:
            key = (alert['track_id'], alert['zone'], alert['type'])
            
            # Deduplication
            if key in self.last_alerts:
                if current_time - self.last_alerts[key] < self.cooldown:
                    continue
            
            self.last_alerts[key] = current_time
            
            # Save snapshot
            date_str = datetime.now().strftime("%Y-%m-%d")
            time_str = datetime.now().strftime("%H-%M-%S")
            dir_path = os.path.join(self.alerts_dir, date_str)
            if not os.path.exists(dir_path):
                os.makedirs(dir_path)
                
            filename = f"{time_str}_{alert['type']}_{alert['zone']}_{alert['track_id']}.jpg"
            filepath = os.path.join(dir_path, filename)
            
            # Draw bbox on snapshot specifically for this alert
            snapshot = frame.copy()
            x1, y1, x2, y2 = alert['bbox']
            cv2.rectangle(snapshot, (x1, y1), (x2, y2), (0, 0, 255), 2)
            cv2.imwrite(filepath, snapshot)
            
            # Write to DB
            db = SessionLocal()
            db_alert = Alert(
                type=alert['type'],
                zone=alert['zone'],
                track_id=alert['track_id'],
                timestamp=current_time,
                snapshot_path=filepath
            )
            db.add(db_alert)
            db.commit()
            db.refresh(db_alert)
            db.close()
            
            alert_payload = {
                "id": db_alert.id,
                "type": alert['type'],
                "zone": alert['zone'],
                "track_id": alert['track_id'],
                "timestamp": current_time,
                "snapshot_url": f"/alerts/{db_alert.id}/snapshot"
            }
            
            processed_alerts.append(alert_payload)
            
            # Broadcast
            await manager.broadcast(json.dumps(alert_payload))
            
        return processed_alerts
