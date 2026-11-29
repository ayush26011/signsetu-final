"""Isolated Flask contract fixtures. No listener, camera, fitting or saved images."""
import io
import json
from pathlib import Path
import sys
from unittest.mock import patch
import cv2
import numpy as np

backend = Path('/Users/ayushtiwari/signsetu_dataset/signsetu-dataset')
sys.path.insert(0, str(backend))
import app
from signsetu_ml.inference import response

client = app.app.test_client()
store = app.app.extensions['signsetu_sessions']
now = [0.0]
store.clock = lambda: now[0]
trace = []
def request(method, path, **kwargs):
    result = client.open(path, method=method, **kwargs)
    assert result.status_code < 400, result.json
    trace.append({'method':method,'path':path,'status':result.status_code,'body':result.json})
    return result.json

with patch('cv2.VideoCapture', side_effect=AssertionError('Camera forbidden')):
    request('GET', '/health')
    session = request('POST', '/sessions')['session_id']
    headers = {'X-SignSetu-Session':session}
    request('GET', '/sessions/current', headers=headers)
    _, image = cv2.imencode('.jpg', np.zeros((24,32,3),np.uint8))
    with patch.object(app.upload_processor, 'predict', return_value=response('hello',.9,'RECOGNIZED',label='hello')):
        for _ in range(5):
            now[0] += .1
            request('POST','/predict',headers=headers,data={'image':(io.BytesIO(image.tobytes()),'fixture.jpg')})
    request('GET','/sentence',headers=headers)
    request('POST','/clear',headers=headers)
    assert request('GET','/sentence',headers=headers)['sentence']==''
    request('DELETE','/sessions/current',headers=headers)
print(json.dumps(trace))
