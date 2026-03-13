import requests

API = "http://localhost:8001/api"

print("=" * 60)
print("  SMART SCAN: Finding parked vehicles in campus footage")
print("=" * 60)

# Step 1: Clear old violations
print("\n[1/3] Clearing previous security log...")
requests.post(f"{API}/reset-alerts")

# Step 2: Get cameras
print("[2/3] Detecting active cameras...")
res = requests.get(f"{API}/videos")
videos = res.json().get("videos", {})
camera_names = list(videos.keys())
print(f"       Found {len(camera_names)} cameras: {camera_names}")

# Step 3: For each camera, process CONSECUTIVE frames so the 
# vehicle tracker can measure dwell time properly.
# We process frames every 1 second for stretches of 15 seconds,
# jumping to different spots in the video to find parked cars.

print("[3/3] Scanning for parked vehicles (this takes a few minutes)...\n")

for vname in camera_names:
    if vname.lower() in ["video1", "video 1", "ab1"]:
        print(f"--- Skipping Camera: {vname} (as requested) ---")
        continue

    print(f"--- Camera: {vname} ---")
    violations_found = 0
    
    # Check multiple spots in the video
    # For a 10-min video: check at 30s, 120s, 240s, 360s, 480s
    # For a 1.5-hour video: also check at 600s, 900s, 1200s, 1800s, 2400s, 3000s
    check_points = [30, 90, 150, 240, 360, 480, 600, 900, 1200, 1800, 2400, 3000]
    
    for start_time in check_points:
        if violations_found >= 3:
            print(f"    Got enough violations for this camera, moving on.")
            break
            
        print(f"  Checking around {start_time}s mark...")
        
        # Process 10 consecutive frames, 1 second apart
        # This gives the tracker enough time to see a car staying put for 5+ seconds
        for sec_offset in range(10):
            timestamp = start_time + sec_offset
            try:
                frame_res = requests.post(f"{API}/process-video-frame", json={
                    "video_name": vname,
                    "timestamp": float(timestamp),
                    "alert_threshold": 5.0  # Real 5-second threshold
                })
                
                if frame_res.status_code == 200:
                    data = frame_res.json()
                    alerts = data.get("new_alerts", [])
                    if alerts:
                        for a in alerts:
                            dur = a.get("duration", 0)
                            vid = a.get("vehicle_id", "?")
                            print(f"    >>> VIOLATION! Vehicle #{vid} parked for {dur:.1f}s")
                        violations_found += len(alerts)
                elif frame_res.status_code == 404:
                    # Timestamp exceeded video length, skip this checkpoint
                    break
            except Exception as e:
                print(f"    Error: {e}")
                break
    
    if violations_found == 0:
        print(f"  No parked vehicles found. Trying denser scan...")
        # Fall back: scan every 5 seconds for 60 seconds at the start
        for sec in range(5, 65, 1):
            try:
                frame_res = requests.post(f"{API}/process-video-frame", json={
                    "video_name": vname,
                    "timestamp": float(sec),
                    "alert_threshold": 5.0
                })
                if frame_res.status_code == 200:
                    data = frame_res.json()
                    alerts = data.get("new_alerts", [])
                    if alerts:
                        for a in alerts:
                            dur = a.get("duration", 0)
                            vid = a.get("vehicle_id", "?")
                            print(f"    >>> VIOLATION! Vehicle #{vid} parked for {dur:.1f}s")
                        violations_found += len(alerts)
                        if violations_found >= 2:
                            break
            except:
                break
    
    print(f"  Result: {violations_found} violation(s) recorded from this camera.\n")

# Final check
print("=" * 60)
res = requests.get(f"{API}/violations")
total = len(res.json())
print(f"  SCAN COMPLETE. Total violations in database: {total}")
print(f"  Refresh your dashboard at http://localhost:3000")
print("=" * 60)
