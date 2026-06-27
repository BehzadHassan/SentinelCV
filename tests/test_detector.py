import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import cv2
from backend.video_source import VideoSource
from backend.detector import Detector

def main():
    source = 0  # webcam
    print(f"Initializing VideoSource with source: {source}")
    vs = VideoSource(source).start()
    
    print("Initializing YOLOv8n Detector...")
    detector = Detector(model_name='yolov8n.pt', conf_threshold=0.45)
    
    # Class names for target classes
    names = {0: 'person', 24: 'backpack', 26: 'handbag', 28: 'suitcase'}

    print("Press 'q' to quit.")
    
    try:
        while True:
            frame = vs.read()
            if frame is None:
                continue
                
            # Run detection
            detections = detector.detect(frame)
            
            # Draw detections
            for bbox, cls, conf in detections:
                x1, y1, x2, y2 = bbox
                label = f"{names.get(cls, str(cls))} {conf:.2f}"
                cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 255, 0), 2)
                cv2.putText(frame, label, (x1, y1 - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 2)

            cv2.imshow("Detector Test", frame)

            if cv2.waitKey(1) & 0xFF == ord('q'):
                break
    except KeyboardInterrupt:
        pass
    finally:
        vs.stop()
        cv2.destroyAllWindows()

if __name__ == '__main__':
    main()
