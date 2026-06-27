import cv2
import asyncio

class Streamer:
    def __init__(self):
        self.latest_frame = None

    def update_frame(self, frame):
        """Updates the latest annotated frame."""
        self.latest_frame = frame

    async def generate(self):
        """Async generator for MJPEG streaming."""
        while True:
            if self.latest_frame is None:
                await asyncio.sleep(0.1)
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
