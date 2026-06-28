import time
import cv2
import numpy as np

class ZoneEngine:
    def __init__(self, zones=None):
        """
        zones: list of dicts. 
        Each dict has: name, type ('restricted', 'loitering', 'abandoned_object'),
                       polygon (list of [x, y]), threshold (seconds)
        """
        self.zones = zones if zones is not None else []
        
        # State tracking for duration-based rules
        # (track_id, zone_name) -> first_seen_timestamp
        self.loiter_timers = {}
        self.abandoned_timers = {}

    def update_zones(self, zones):
        self.zones = zones

    def process(self, tracks, frame=None):
        """
        tracks: list of [track_id, bbox, class_id, age]
        Returns list of alerts: 
        [{"type": "breach", "zone": "Zone A", "track_id": 12, "timestamp": 12345.67}, ...]
        """
        alerts = []
        current_time = time.time()
        
        # Separate persons and bags
        persons = []
        bags = []
        
        for t in tracks:
            track_id, bbox, cls, age, conf = t
            x1, y1, x2, y2 = bbox
            centroid = (int((x1 + x2) / 2), int((y1 + y2) / 2))
            track_info = {
                'track_id': track_id, 'bbox': bbox, 'cls': cls,
                'centroid': centroid, 'width': x2 - x1
            }
            if cls == 0:
                persons.append(track_info)
            elif cls in [24, 26, 28]: # backpack=24, handbag=26, suitcase=28
                bags.append(track_info)

        # Track which person/bag is in which zone
        # To handle timer resets when they leave the zone
        current_loiterers = set()
        current_abandoned = set()

        for zone in self.zones:
            zone_name = zone['name']
            zone_type = zone['type']
            polygon = np.array(zone['polygon'], np.int32)
            threshold = zone.get('threshold', 30)

            if zone_type == 'restricted':
                for p in persons:
                    if cv2.pointPolygonTest(polygon, p['centroid'], False) >= 0:
                        alerts.append({
                            "type": "restricted_breach",
                            "zone": zone_name,
                            "track_id": p['track_id'],
                            "timestamp": current_time,
                            "bbox": p['bbox']
                        })
                        
            elif zone_type == 'loitering':
                for p in persons:
                    if cv2.pointPolygonTest(polygon, p['centroid'], False) >= 0:
                        state_key = (p['track_id'], zone_name)
                        current_loiterers.add(state_key)
                        
                        if state_key not in self.loiter_timers:
                            self.loiter_timers[state_key] = current_time
                        else:
                            time_in_zone = current_time - self.loiter_timers[state_key]
                            if time_in_zone > threshold:
                                alerts.append({
                                    "type": "loitering",
                                    "zone": zone_name,
                                    "track_id": p['track_id'],
                                    "timestamp": current_time,
                                    "bbox": p['bbox']
                                })
                                # Optionally, to prevent spamming every frame, we can reset the timer
                                # or rely on the AlertManager deduplication. Let's rely on AlertManager.

            elif zone_type == 'abandoned_object':
                for b in bags:
                    if cv2.pointPolygonTest(polygon, b['centroid'], False) >= 0:
                        # Check proximity to any person (1.5x width)
                        owner_nearby = False
                        b_width = b['width']
                        for p in persons:
                            px, py = p['centroid']
                            bx, by = b['centroid']
                            dist = np.sqrt((px - bx)**2 + (py - by)**2)
                            if dist <= b_width * 1.5:
                                owner_nearby = True
                                break
                                
                        if not owner_nearby:
                            state_key = (b['track_id'], zone_name)
                            current_abandoned.add(state_key)
                            
                            if state_key not in self.abandoned_timers:
                                self.abandoned_timers[state_key] = current_time
                            else:
                                time_abandoned = current_time - self.abandoned_timers[state_key]
                                if time_abandoned > threshold:
                                    alerts.append({
                                        "type": "abandoned_object",
                                        "zone": zone_name,
                                        "track_id": b['track_id'],
                                        "timestamp": current_time,
                                        "bbox": b['bbox']
                                    })
                                    
        # Cleanup timers for objects that left the zones
        keys_to_remove = [k for k in self.loiter_timers if k not in current_loiterers]
        for k in keys_to_remove:
            del self.loiter_timers[k]
            
        keys_to_remove = [k for k in self.abandoned_timers if k not in current_abandoned]
        for k in keys_to_remove:
            del self.abandoned_timers[k]

        return alerts
