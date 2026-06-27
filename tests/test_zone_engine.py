import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import cv2
import numpy as np
from backend.video_source import VideoSource
from backend.tracker import Tracker
from backend.zone_engine import ZoneEngine

def main():
    source = 0  # webcam
    print(f"Initializing VideoSource with source: {source}")
    vs = VideoSource(source).start()
    
    print("Initializing Tracker...")
    tracker = Tracker(model_name='yolov8n.pt', conf_threshold=0.45)
    
    # Define some hardcoded zones for testing
    # Assuming webcam resolution is likely 640x480 or 1280x720, we create some arbitrary polygons
    test_zones = [
        {
            "name": "Left Half Restricted",
            "type": "restricted",
            "polygon": [[0, 0], [320, 0], [320, 480], [0, 480]],
            "threshold": 0
        },
        {
            "name": "Right Half Loitering",
            "type": "loitering",
            "polygon": [[320, 0], [640, 0], [640, 480], [320, 480]],
            "threshold": 3  # short threshold for testing
        }
    ]
    
    print("Initializing Zone Engine...")
    engine = ZoneEngine(zones=test_zones)

    print("Press 'q' to quit.")
    
    try:
        while True:
            frame = vs.read()
            if frame is None:
                continue
                
            # Resize frame to 640x480 to match hardcoded zones
            frame = cv2.resize(frame, (640, 480))
                
            # Run tracking
            tracks = tracker.track(frame)
            
            # Process zones
            alerts = engine.process(tracks, frame)
            
            # Print alerts to terminal
            for alert in alerts:
                print(f"ALERT! {alert['type']} in {alert['zone']} (Track: {alert['track_id']})")
            
            # Draw zones
            for zone in test_zones:
                poly = np.array(zone['polygon'], np.int32).reshape((-1, 1, 2))
                color = (0, 0, 255) if zone['type'] == 'restricted' else (0, 165, 255)
                cv2.polylines(frame, [poly], isClosed=True, color=color, thickness=2)
                cv2.putText(frame, zone['name'], (poly[0][0][0], poly[0][0][1] + 20), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)
            
            # Draw tracks
            for track_id, bbox, cls, age in tracks:
                x1, y1, x2, y2 = bbox
                centroid = (int((x1 + x2) / 2), int((y1 + y2) / 2))
                cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 255, 0), 2)
                cv2.circle(frame, centroid, 4, (0, 255, 0), -1)

            cv2.imshow("Zone Engine Test", frame)

            if cv2.waitKey(1) & 0xFF == ord('q'):
                break
    except KeyboardInterrupt:
        pass
    finally:
        vs.stop()
        cv2.destroyAllWindows()

if __name__ == '__main__':
    main()
