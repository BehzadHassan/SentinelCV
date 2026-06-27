import cv2
import threading
import queue
import time

class VideoSource:
    def __init__(self, source, max_queue_size=5):
        """
        Initializes the VideoSource.
        source: can be an integer (0 for webcam), a string (file path), or an RTSP URL.
        """
        self.source = source
        self.max_queue_size = max_queue_size
        self.cap = cv2.VideoCapture(self.source)
        
        if not self.cap.isOpened():
            raise ValueError(f"Unable to open video source: {self.source}")
            
        self.q = queue.Queue(maxsize=self.max_queue_size)
        self.stopped = False
        self.thread = threading.Thread(target=self._update, daemon=True)

    def start(self):
        """Starts the background thread reading frames."""
        self.thread.start()
        return self

    def _update(self):
        consecutive_failures = 0
        while not self.stopped:
            if not self.q.full():
                ret, frame = self.cap.read()
                if not ret:
                    consecutive_failures += 1
                    if consecutive_failures > 5:
                        print(f"Failed to read from source {self.source} consecutively. Stopping.")
                        self.stopped = True
                        break
                        
                    # Check if it's a local file and loop it
                    if isinstance(self.source, str) and not self.source.startswith('rtsp') and self.source != '0':
                        self.cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                        time.sleep(0.1) # Small delay to prevent tight CPU loop on corrupt files
                        continue
                    else:
                        self.stopped = True
                        break
                
                consecutive_failures = 0
                self.q.put(frame)
            else:
                # If queue is full, sleep briefly to yield control
                time.sleep(0.01)

    def read(self):
        """Returns the next frame from the queue. Returns None if stopped and queue is empty."""
        if self.stopped and self.q.empty():
            return None
            
        try:
            return self.q.get_nowait()
        except queue.Empty:
            return None

    def stop(self):
        """Stops the reader thread and releases resources."""
        self.stopped = True
        if self.thread.is_alive():
            self.thread.join()
        self.cap.release()
