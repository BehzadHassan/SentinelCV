import cv2
import numpy as np

class Annotator:
    def __init__(self):
        # Class names mapping
        self.names = {0: 'person', 24: 'backpack', 26: 'handbag', 28: 'suitcase'}

    def annotate(self, frame, tracks, zones, active_alerts, fps=0.0, class_names=None):
        """
        Draws tracks, zones, and alerts on the frame.
        """
        annotated = frame.copy()
        
        # 1. Draw Zones
        for zone in zones:
            poly = np.array(zone['polygon'], np.int32).reshape((-1, 1, 2))
            
            # Check if this zone has an active alert
            zone_alert = any(a['zone'] == zone['name'] for a in active_alerts)
            
            color = (0, 0, 255) if zone_alert else (0, 255, 0)
            
            # Draw filled polygon with opacity
            overlay = annotated.copy()
            cv2.fillPoly(overlay, [poly], color)
            cv2.addWeighted(overlay, 0.2, annotated, 0.8, 0, annotated)
            
            # Draw border
            cv2.polylines(annotated, [poly], isClosed=True, color=color, thickness=2)
            cv2.putText(annotated, zone['name'], (poly[0][0][0], poly[0][0][1] - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)
            
        # 2. Draw Tracks
        for track_id, bbox, cls, age, conf in tracks:
            x1, y1, x2, y2 = bbox
            
            # Check if this track is currently triggering an alert
            track_alert = any(a['track_id'] == track_id for a in active_alerts)
            
            if track_alert:
                color = (0, 0, 255)  # Red for breaching
            else:
                color = (0, 255, 0)  # Green for normal
                
            names_dict = class_names if class_names is not None else self.names
            class_name = names_dict.get(cls, str(cls))
            label = f"ID:{track_id} {class_name} {conf:.2f}"
            cv2.rectangle(annotated, (x1, y1), (x2, y2), color, 2)
            cv2.putText(annotated, label, (x1, y1 - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)

        # 3. Draw Alert Banner if any active alerts
        if active_alerts:
            # Draw red banner at the top
            h, w = annotated.shape[:2]
            cv2.rectangle(annotated, (0, 0), (w, 40), (0, 0, 255), -1)
            text = f"ALERT: {len(active_alerts)} Active Breaches"
            cv2.putText(annotated, text, (20, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)
            
        # 4. Draw System Stats
        fps_text = f"Tracks: {len(tracks)} | FPS: {fps}"
        cv2.putText(annotated, fps_text, (20, annotated.shape[0] - 20), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)

        return annotated
