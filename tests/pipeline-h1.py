"""Software assertions for byte/channel transformations and failure provenance only."""
import sys,unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock
import cv2,numpy as np
sys.path.insert(0,'/Users/ayushtiwari/signsetu_dataset/signsetu-dataset')
from signsetu_ml.image_input import UploadedFrameProcessor,decode_image,ImageInputError
from signsetu_ml.inference import InferenceService

class PipelineTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.service=InferenceService(Path('/Users/ayushtiwari/signsetu_dataset/signsetu-dataset'))
 def processor(self,result):
  graph=Mock();graph.process.return_value=SimpleNamespace(multi_hand_landmarks=result)
  return UploadedFrameProcessor(self.service,lambda:graph),graph
 def test_flip_then_bgr_to_rgb_exactly_once(self):
  frame=np.array([[[10,20,30],[40,50,60]]],dtype=np.uint8)
  processor,graph=self.processor([])
  result=processor.predict(frame)
  np.testing.assert_array_equal(graph.process.call_args.args[0],np.array([[[60,50,40],[30,20,10]]],dtype=np.uint8))
  self.assertEqual(result['status'],'NO_HAND');processor.close()
 def test_png_decode_preserves_bgr_bytes(self):
  frame=np.array([[[10,20,30],[40,50,60]]],dtype=np.uint8)
  ok,data=cv2.imencode('.png',frame);self.assertTrue(ok)
  np.testing.assert_array_equal(decode_image(data.tobytes(),'image/png'),frame)
 def test_invalid_decode_is_error_not_no_hand(self):
  with self.assertRaises(ImageInputError):decode_image(b'broken JPEG','image/jpeg')
 def test_invalid_landmarks_are_not_no_hand(self):
  processor,_=self.processor([[{'x':.5,'y':.5}]*20])
  self.assertEqual(processor.predict(np.zeros((20,20,3),np.uint8))['status'],'INVALID_LANDMARKS');processor.close()
 def test_collapsed_hand_quality_is_not_no_hand(self):
  processor,_=self.processor([[{'x':.5,'y':.5}]*21])
  self.assertEqual(processor.predict(np.zeros((20,20,3),np.uint8))['status'],'REJECTED_QUALITY');processor.close()
 def test_graph_failure_is_not_no_hand(self):
  processor,graph=self.processor([]);graph.process.side_effect=RuntimeError('software fixture')
  with self.assertLogs('signsetu_ml.image_input',level='ERROR'):
   result=processor.predict(np.zeros((20,20,3),np.uint8))
  self.assertEqual(result['error_code'],'FRAME_PROCESSING_FAILED');processor.close()

if __name__=='__main__':unittest.main(verbosity=2)
