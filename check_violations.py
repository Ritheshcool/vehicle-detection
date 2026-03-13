import requests
res = requests.get("http://localhost:8001/api/violations")
data = res.json()
print(f"Total violations: {len(data)}")
for v in data:
    print(f"  Vehicle #{v['vehicle_id']} | Camera: {v['location'][:40]} | Dwell: {v['duration']:.1f}s | Snapshot: {'YES' if v.get('snapshot_url') else 'NO'}")
