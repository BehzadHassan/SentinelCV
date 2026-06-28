from ultralytics import YOLO
import torch

class Tracker:
    def __init__(self, model_name='yolov8s.pt', conf_threshold=0.25):
        self.conf_threshold = conf_threshold
        self.device = 'cuda' if torch.cuda.is_available() else 'cpu'
        
        self.model = YOLO(model_name)
        if self.device == 'cuda':
            self.model.to(self.device)
            self.model.half()
            
        self.names = self.model.names
        # Keep track of age: how many frames a track has been alive
        # dict: track_id -> frames_alive
        self.track_ages = {}

    def track(self, frame):
        """
        Runs YOLOv8s + ByteTrack.
        Returns a list of tracks: [track_id, bbox(x1, y1, x2, y2), class_id, age, conf]
        """
        # Run inference with tracking (detect all classes)
        results = self.model.track(
            frame, 
            persist=True, 
            tracker="bytetrack.yaml", 
            conf=self.conf_threshold, 
            verbose=False,
            half=(self.device == 'cuda')
        )
        
        active_tracks = []
        current_frame_ids = set()
        
        for result in results:
            boxes = result.boxes
            # Ultralytics track IDs are sometimes None if track is lost
            if boxes.id is not None:
                track_ids = boxes.id.int().cpu().tolist()
                for i, box in enumerate(boxes):
                    x1, y1, x2, y2 = box.xyxy[0].tolist()
                    cls = int(box.cls[0].item())
                    conf = box.conf[0].item()
                    track_id = track_ids[i]
                    
                    # Update age
                    self.track_ages[track_id] = self.track_ages.get(track_id, 0) + 1
                    age = self.track_ages[track_id]
                    
                    active_tracks.append([
                        track_id,
                        [int(x1), int(y1), int(x2), int(y2)],
                        cls,
                        age,
                        conf
                    ])
                    current_frame_ids.add(track_id)
                    
        # Cleanup old ages
        # Remove IDs that are no longer in the current frame to prevent memory leak
        # Though ByteTrack might bring them back, we can just let it reset age or keep them for a while.
        # Let's keep them for 30 frames (approx 1 sec) before deleting.
        # For simplicity, we just delete if not in current frame, meaning age resets if they disappear.
        keys_to_delete = [k for k in self.track_ages.keys() if k not in current_frame_ids]
        for k in keys_to_delete:
            del self.track_ages[k]
                
        return active_tracks
