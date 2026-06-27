import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import cv2
from backend.video_source import VideoSource
from backend.tracker import Tracker

def main():
    source = 0  # webcam
    print(f"Initializing VideoSource with source: {source}")
    vs = VideoSource(source).start()
    
    print("Initializing Tracker...")
    tracker = Tracker(model_name='yolov8n.pt', conf_threshold=0.45)
    
    # Class names
    names = {0: 'person', 24: 'backpack', 26: 'handbag', 28: 'suitcase'}

    print("Press 'q' to quit.")
    
    try:
        while True:
            frame = vs.read()
            if frame is None:
                continue
                
            # Run tracking
            tracks = tracker.track(frame)
            
            # Draw tracks
            for track_id, bbox, cls, age in tracks:
                x1, y1, x2, y2 = bbox
                label = f"ID:{track_id} {names.get(cls, str(cls))} Age:{age}"
                
                # Different color per track_id
                color = ((track_id * 50) % 255, (track_id * 100) % 255, (track_id * 150) % 255)
                
                cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)
                cv2.putText(frame, label, (x1, y1 - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)

            cv2.imshow("Tracker Test", frame)

            if cv2.waitKey(1) & 0xFF == ord('q'):
                break
    except KeyboardInterrupt:
        pass
    finally:
        vs.stop()
        cv2.destroyAllWindows()

if __name__ == '__main__':
    main()
