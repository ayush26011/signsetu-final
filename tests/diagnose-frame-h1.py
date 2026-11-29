"""Transient diagnostic input over stdin; output contains metrics only, never images/landmarks."""
import base64,hashlib,json,sys,time
from pathlib import Path
import cv2,numpy as np,mediapipe as mp
root=Path('/Users/ayushtiwari/signsetu_dataset/signsetu-dataset');sys.path.insert(0,str(root))
from signsetu_ml.image_input import decode_image,UploadedFrameProcessor
from signsetu_ml.inference import InferenceService
from signsetu_ml.features import extract_features,FeatureError

frames=json.load(sys.stdin)
service=InferenceService(root);assert service.ready
config={'static_image_mode':True,'max_num_hands':1,'min_detection_confidence':.75,'min_tracking_confidence':.75}
start=time.perf_counter();detector=mp.solutions.hands.Hands(**config);init_ms=(time.perf_counter()-start)*1000
collector=mp.solutions.hands.Hands(static_image_mode=False,max_num_hands=2,min_detection_confidence=.75,min_tracking_confidence=.75)

def detect(image,graph):
 start=time.perf_counter();result=graph.process(image);hands=result.multi_hand_landmarks or []
 info={'hands':len(hands),'landmark_counts':[len(h.landmark) for h in hands], 'processing_ms':(time.perf_counter()-start)*1000}
 if hands:
  try:info['features_count']=len(extract_features(hands[0]));info['canonical_validation']='valid'
  except FeatureError as e:info['canonical_validation']=str(e)
  info['prediction']=service.predict_landmarks(hands[0])
 return info
results=[]
try:
 for item in frames:
  jpeg=base64.b64decode(item['jpeg'],validate=True);png=base64.b64decode(item['png'],validate=True)
  bgr=decode_image(jpeg,'image/jpeg');lossless=decode_image(png,'image/png')
  raw_rgb=cv2.cvtColor(lossless,cv2.COLOR_BGR2RGB)
  rgb=cv2.cvtColor(bgr,cv2.COLOR_BGR2RGB);gray=cv2.cvtColor(bgr,cv2.COLOR_BGR2GRAY)
  jhash=hashlib.sha256(jpeg).hexdigest();rhash=hashlib.sha256(raw_rgb.tobytes()).hexdigest()
  assert jhash==item['jpeg_sha256'] and rhash==item['raw_rgb_sha256']
  results.append({'index':item['index'],'jpeg_bytes':len(jpeg),'png_bytes':len(png),'encoding':'JPEG / PNG control',
   'jpeg_magic':jpeg[:2].hex(),'decoded_shape':list(bgr.shape),'dtype':str(bgr.dtype),'decode_success':True,
   'decoder_order':'BGR','mediapipe_order':'RGB','browser_raw_rgb_hash_matches_lossless_decode':True,
   'jpeg_hash_matches_browser_upload':True,'browser':item['metadata'],
   'brightness':{'mean_gray':float(gray.mean()),'std_gray':float(gray.std()),'dark_fraction_below_20':float((gray<20).mean()),'bright_fraction_above_235':float((gray>235).mean()),'laplacian_variance':float(cv2.Laplacian(gray,cv2.CV_64F).var())},
   'rgb_channel_means':[float(x) for x in rgb.mean(axis=(0,1))],
   'jpeg_vs_lossless_mean_absolute_error':float(np.abs(rgb.astype(float)-raw_rgb.astype(float)).mean()),
   'live_response':item['response'],
   'variants':{'production_jpeg_mirrored_rgb':detect(cv2.flip(rgb,1),detector),
               'lossless_png_mirrored_rgb':detect(cv2.flip(raw_rgb,1),detector),
               'jpeg_unmirrored_rgb':detect(rgb,detector),
               'wrong_bgr_negative_control':detect(cv2.flip(bgr,1),detector),
               'stage_c_tracking_mode_rgb':detect(cv2.flip(rgb,1),collector)}})
finally:detector.close();collector.close()
print(json.dumps({'mediapipe_version':mp.__version__,'config':config,'initialization_succeeded':True,'init_ms':init_ms,'frames':results,'images_saved':False}))
