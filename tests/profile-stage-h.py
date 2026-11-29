"""Read-only inference profiling. No fitting, camera acquisition or data writes."""
import csv,json,sys,time,statistics,subprocess
from pathlib import Path
import numpy as np
import cv2
root=Path('/Users/ayushtiwari/signsetu_dataset/signsetu-dataset');sys.path.insert(0,str(root))
from signsetu_ml.inference import InferenceService
from signsetu_ml.features import features_from_record,extract_features
from signsetu_ml.image_input import decode_image
from signsetu_ml.stability import RecognitionEngine

def summary(values):
 return {'n':len(values),'min_ms':min(values),'median_ms':statistics.median(values),'p95_ms':float(np.percentile(values,95)),'max_ms':max(values)}
def measure(fn,n):
 values=[]
 for _ in range(n):
  start=time.perf_counter();fn();values.append((time.perf_counter()-start)*1000)
 return summary(values)
start=time.perf_counter();service=InferenceService(root);assert service.ready
load_ms=(time.perf_counter()-start)*1000
with (root/'data/clean/legacy-v1/samples.csv').open() as f:records=list(csv.DictReader(f))
labels=list(service.encoder.classes_)
inputs=[np.asarray(features_from_record(next(r for r in records if r['label']==label)),np.float32).reshape(1,42) for label in labels]
features=inputs[0].reshape(21,2).astype(float);offset=.5-(features.max(axis=0)+features.min(axis=0))/2
points=[{'x':float(x),'y':float(y)} for x,y in features+offset]
feature_ms=measure(lambda:extract_features(points),100)
classifier={}
for n_jobs in (-1,1):
 # Diagnostic in-memory setting on an isolated loaded copy only. Never saved or deployed.
 service.model.n_jobs=n_jobs
 cold=measure(lambda:service.model.predict_proba(inputs[0]),1)
 timings=[]
 for x in inputs*3:
  start=time.perf_counter();service.model.predict_proba(x);timings.append((time.perf_counter()-start)*1000)
 classifier[str(n_jobs)]={'first_call':cold,'warm':summary(timings)}
service.model.n_jobs=-1
_,blob=cv2.imencode('.jpg',np.zeros((480,640,3),np.uint8));data=blob.tobytes()
decode=measure(lambda:decode_image(data,'image/jpeg'),30)
frame=decode_image(data,'image/jpeg')
convert=measure(lambda:cv2.cvtColor(cv2.flip(frame,1),cv2.COLOR_BGR2RGB),30)
import mediapipe as mp
start=time.perf_counter();detector=mp.solutions.hands.Hands(static_image_mode=True,max_num_hands=1,min_detection_confidence=.75,min_tracking_confidence=.75)
init_ms=(time.perf_counter()-start)*1000
rgb=cv2.cvtColor(frame,cv2.COLOR_BGR2RGB)
cold_mp=measure(lambda:detector.process(rgb),1);warm_mp=measure(lambda:detector.process(rgb),15);detector.close()
now=[0.];engine=RecognitionEngine(clock=lambda:now[0])
def temporal():
 now[0]+=.1;engine.update({'status':'RECOGNIZED','label':'hello','confidence':.9})
temporal_ms=measure(temporal,1000)
result={'scope':'isolated read-only microbenchmark, not live server latency or accuracy',
 'model':{'type':type(service.model).__name__,'estimators':service.model.n_estimators,'features':service.model.n_features_in_,'production_n_jobs':-1,'labels':labels},
 'model_load_ms':load_ms,'feature_extraction':feature_ms,'classifier_by_in_memory_n_jobs':classifier,
 'jpeg_decode':decode,'flip_rgb':convert,'mediapipe_init_ms':init_ms,'mediapipe_blank_first':cold_mp,'mediapipe_blank_warm':warm_mp,
 'stability_fixture':temporal_ms,'notes':['Stored legitimate samples used only for timing; no score/generalization claim.','n_jobs=1 is an isolated diagnostic comparison, not a production change.','MediaPipe image fixture is blank; complex real hand frames can differ.']}
Path('reports/stage-h-v1/profile.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
