import requests, numpy as np, io
from PIL import Image

BASE = 'http://localhost:8001'

# Health check
r = requests.get(BASE + '/health')
h = r.json()
print('=== Health ===')
print('  Status    :', h['status'])
print('  Model MB  :', h['model_size_mb'])
print('  Mode      :', h['mode'])
print('  Real model:', h['real_model'])

def make_grayscale_oct():
    arr = np.zeros((200, 200), dtype=np.uint8)
    for y, bright in [(45,220),(55,130),(68,195),(82,115),(95,235),(108,155)]:
        arr[y:y+5, :] = bright
    arr += np.random.randint(0, 18, arr.shape, dtype=np.uint8)
    img = Image.fromarray(arr, mode='L').convert('RGB')
    buf = io.BytesIO()
    img.save(buf, format='JPEG')
    buf.seek(0)
    return buf

# OCT image prediction
print()
print('=== OCT Image Prediction ===')
buf = make_grayscale_oct()
r2  = requests.post(BASE + '/predict', files={'image': ('oct_test.jpg', buf, 'image/jpeg')})
d   = r2.json()
print('  HTTP Status :', r2.status_code)
if r2.status_code == 200:
    print('  Prediction  :', d['predicted_class'])
    print('  Confidence  :', round(d['confidence']*100, 1), '%')
    print('  Heuristic?  :', d.get('is_heuristic', False))
    for cls, prob in d['probabilities'].items():
        bar = int(prob * 30) * '#'
        print('  ' + cls.ljust(8) + ': ' + str(round(prob*100, 1)).rjust(5) + '% ' + bar)
else:
    print('  Error:', d)

# Fake screenshot (colorful image - should be rejected)
print()
print('=== Fake Screenshot (should be rejected) ===')
fake = Image.new('RGB', (300, 300), color=(220, 80, 30))
buf2 = io.BytesIO()
fake.save(buf2, format='JPEG')
buf2.seek(0)
r3 = requests.post(BASE + '/predict', files={'image': ('screenshot.jpg', buf2, 'image/jpeg')})
d3 = r3.json()
print('  HTTP Status :', r3.status_code)
print('  Error type  :', d3.get('error_type', 'N/A'))
print('  Message     :', d3.get('error', '')[:90])

print()
if r2.status_code == 200 and r3.status_code == 400:
    print('SUCCESS: Real model predicts OCT images + rejects fake ones!')
else:
    print('ISSUE: Check above outputs')
