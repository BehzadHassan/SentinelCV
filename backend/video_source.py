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
        
        # Detect SAR (Sample Aspect Ratio) for anamorphic streams
        # OpenCV ignores SAR metadata, so we need to correct it manually
        self.sar = self._detect_sar()
        self.display_size = None  # Will be computed on first frame
            
        self.q = queue.Queue(maxsize=self.max_queue_size)
        self.stopped = False
        self.thread = threading.Thread(target=self._update, daemon=True)
    
    def _detect_sar(self):
        """
        Detect the Sample Aspect Ratio.
        Returns (sar_w, sar_h) tuple. (1, 1) means square pixels (no correction needed).
        """
        # Try to read SAR from OpenCV (works on some backends)
        sar_num = self.cap.get(cv2.CAP_PROP_SAR_NUM)
        sar_den = self.cap.get(cv2.CAP_PROP_SAR_DEN)
        
        if sar_num > 0 and sar_den > 0 and sar_num != sar_den:
            print(f"[VideoSource] SAR detected from stream: {int(sar_num)}:{int(sar_den)}")
            return (sar_num, sar_den)
        
        # Fallback: detect common anamorphic CCTV resolutions
        w = int(self.cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        h = int(self.cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        
        # Common anamorphic resolutions used by Hikvision, Dahua, etc.
        anamorphic_map = {
            (960, 1080): (2, 1),    # Half-width 1080p → display as 1920×1080
            (960, 576): (4, 3),     # PAL anamorphic → display as 1280×576
            (480, 1080): (4, 1),    # Quarter-width 1080p → display as 1920×1080
            (704, 576): (12, 11),   # PAL D1 → display as ~768×576
            (704, 480): (10, 11),   # NTSC D1 → display as ~640×480
        }
        
        if (w, h) in anamorphic_map:
            sar = anamorphic_map[(w, h)]
            print(f"[VideoSource] Detected anamorphic resolution {w}×{h}, applying SAR {sar[0]}:{sar[1]}")
            return sar
        
        # No correction needed
        return (1, 1)
    
    def _correct_frame(self, frame):
        """Resize frame to correct display aspect ratio based on SAR."""
        if self.sar == (1, 1):
            return frame
        
        h, w = frame.shape[:2]
        sar_w, sar_h = self.sar
        
        # Calculate display dimensions
        display_w = int(w * sar_w / sar_h)
        display_h = h
        
        if self.display_size is None:
            self.display_size = (display_w, display_h)
            print(f"[VideoSource] Correcting {w}×{h} → {display_w}×{display_h} (SAR {sar_w}:{sar_h})")
        
        return cv2.resize(frame, (display_w, display_h), interpolation=cv2.INTER_LINEAR)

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
                # Apply SAR correction before queueing
                frame = self._correct_frame(frame)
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

