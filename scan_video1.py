import requests

API = "http://localhost:8001/api"

# Only scan video1 this time (the 1.5-hour clip that failed)
print("Scanning video1 with dense consecutive frames...")

# Process 20 consecutive frames (1 second apart) at various points
# This gives the tracker enough consecutive data to accumulate 5+ seconds
check_points = [10, 60, 120, 200, 300, 420, 540]

for start in check_points:
    print(f"\n  Processing {start}s to {start+20}s consecutively...")
    for t in range(start, start + 20):
        try:
            res = requests.post(f"{API}/process-video-frame", json={
                "video_name": "video1",
                "timestamp": float(t),
                "alert_threshold": 5.0
            })
            if res.status_code == 200:
                data = res.json()
                vehicles = data.get("vehicles", [])
                alerts = data.get("new_alerts", [])
                violations = [v for v in vehicles if v.get("status") == "violation"]
                
                if alerts:
                    for a in alerts:
                        print(f"    >>> VIOLATION at {t}s! Vehicle #{a.get('vehicle_id')} parked {a.get('duration', 0):.1f}s")
                elif violations:
                    print(f"    {t}s: {len(violations)} vehicle(s) in violation state (waiting for new_alert trigger)")
                else:
                    moving = len(vehicles)
                    if moving > 0:
                        durations = [f"#{v['id']}:{v['duration']:.1f}s" for v in vehicles[:3]]
                        print(f"    {t}s: {moving} vehicles detected, durations: {', '.join(durations)}")
            elif res.status_code == 404:
                print(f"    {t}s: past end of video")
                break
        except Exception as e:
            print(f"    Error: {e}")
            break

# Check final result
print("\n\nFinal violation count:")
res = requests.get(f"{API}/violations")
data = res.json()
print(f"Total: {len(data)}")
for v in data:
    print(f"  Vehicle #{v['vehicle_id']} | Cam: {v['location'][:30]} | Dwell: {v['duration']:.1f}s")
