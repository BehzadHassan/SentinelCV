import cv2
import asyncio
import time
import numpy as np

class Streamer:
    def __init__(self):
        self.latest_frame = None
        self.last_update_time = 0

    def update_frame(self, frame):
        """Updates the latest annotated frame."""
        self.latest_frame = frame
        self.last_update_time = time.time()

    async def generate(self):
        """Async generator for MJPEG streaming."""
        while True:
            if self.latest_frame is None or (time.time() - self.last_update_time > 2.0):
                # If no frames for 2 seconds, yield a NO SIGNAL frame
                blank = np.zeros((480, 640, 3), dtype=np.uint8)
                cv2.putText(blank, "NO SIGNAL", (230, 240), cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 0, 255), 2)
                ret, buffer = cv2.imencode('.jpg', blank)
                if ret:
                    frame_bytes = buffer.tobytes()
                    yield (b'--frame\r\n'
                           b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n')
                await asyncio.sleep(1.0)
                continue
                
            # Encode frame to JPEG
            ret, buffer = cv2.imencode('.jpg', self.latest_frame)
            if not ret:
                await asyncio.sleep(0.1)
                continue
                
            frame_bytes = buffer.tobytes()
            
            # Yield in multipart format
            yield (b'--frame\r\n'
                   b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n')
                   
            # Limit framerate of the stream to ~25 fps to save bandwidth
            await asyncio.sleep(1/25.0)

streamer = Streamer()
