from ultralytics import YOLO
import torch

class Detector:
    def __init__(self, model_name='yolov8n.pt', conf_threshold=0.45):
        self.conf_threshold = conf_threshold
        # Move model to CUDA if available and enable half precision (fp16)
        self.device = 'cuda' if torch.cuda.is_available() else 'cpu'
        
        self.model = YOLO(model_name)
        if self.device == 'cuda':
            self.model.to(self.device)
            self.model.half() # fp16 for VRAM efficiency
            
        # Classes: 0: person, 24: backpack, 26: handbag, 28: suitcase
        self.target_classes = [0, 24, 26, 28]

    def detect(self, frame):
        """
        Runs YOLOv8n inference on the frame.
        Returns a list of detections: [bbox(x1, y1, x2, y2), class_id, confidence]
        """
        if self.device == 'cuda':
            # Convert frame to tensor if using half precision
            pass # ultralytics handles this internally, but to be sure we just pass the frame
            
        # Run inference
        results = self.model(frame, classes=self.target_classes, conf=self.conf_threshold, verbose=False, half=(self.device == 'cuda'))
        
        detections = []
        for result in results:
            boxes = result.boxes
            for box in boxes:
                x1, y1, x2, y2 = box.xyxy[0].tolist()
                conf = box.conf[0].item()
                cls = int(box.cls[0].item())
                
                detections.append([
                    [int(x1), int(y1), int(x2), int(y2)],
                    cls,
                    conf
                ])
                
        return detections
