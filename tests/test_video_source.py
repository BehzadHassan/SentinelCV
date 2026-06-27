import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import cv2
from backend.video_source import VideoSource

def main():
    # Use 0 for default webcam, or provide a path to a video file
    source = 0
    print(f"Initializing VideoSource with source: {source}")
    vs = VideoSource(source).start()

    print("Press 'q' to quit.")
    
    try:
        while True:
            frame = vs.read()
            if frame is None:
                continue

            cv2.imshow("Video Source Test", frame)

            if cv2.waitKey(1) & 0xFF == ord('q'):
                break
    except KeyboardInterrupt:
        pass
    finally:
        vs.stop()
        cv2.destroyAllWindows()

if __name__ == '__main__':
    main()
