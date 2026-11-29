"""Actual HTTP error/recovery checks; only disposable sessions and blank image fixture."""
import io,json,time,urllib.request,urllib.error
from pathlib import Path
import cv2,numpy as np
base='http://127.0.0.1:5002';origin='http://localhost:5175';cases=[];sessions=[]
def request(name,method,path,expected,session=None,data=None,headers=None):
 h={'Origin':origin};h.update(headers or {})
 if session:h['X-SignSetu-Session']=session
 start=time.perf_counter()
 try:r=urllib.request.urlopen(urllib.request.Request(base+path,method=method,headers=h,data=data),timeout=20)
 except urllib.error.HTTPError as e:r=e
 raw=r.read();body=json.loads(raw) if raw else None
 cases.append({'case':name,'expected_http':expected,'actual_http':r.status,'pass':r.status==expected,'ms':(time.perf_counter()-start)*1000,'response':body,'cors':r.headers.get('Access-Control-Allow-Origin')})
 assert r.status==expected,(name,r.status,body)
 return body

def multipart(content):
 return b'--stageh\r\nContent-Disposition: form-data; name="image"; filename="fixture.jpg"\r\nContent-Type: image/jpeg\r\n\r\n'+content+b'\r\n--stageh--\r\n'
try:
 request('health','GET','/health',200)
 request('CORS preflight','OPTIONS','/predict',200,headers={'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'x-signsetu-session,content-type'})
 for _ in range(2):sessions.append(request('create isolated session','POST','/sessions',201,data=b'')['session_id'])
 a,b=sessions
 request('invalid session','GET','/sessions/current',404,'not-a-real-session')
 request('missing image','POST','/predict',400,a,data=b'')
 request('JSON is not an image','POST','/predict',400,a,data=b'{}',headers={'Content-Type':'application/json'})
 for name,data,expected in [('empty',b'',400),('unsupported',b'GIF89a',415),('corrupt JPEG',b'\xff\xd8bad',400),('oversized',b'x'*(2*1024*1024+1),413)]:
  request(name,'POST','/predict',expected,a,multipart(data),{'Content-Type':'multipart/form-data; boundary=stageh'})
 _,image=cv2.imencode('.jpg',np.full((240,320,3),127,np.uint8))
 for i in range(5):
  result=request('no-hand repeated frame '+str(i),'POST','/predict',200,a,multipart(image.tobytes()),{'Content-Type':'multipart/form-data; boundary=stageh'})
  assert result['status']=='NO_HAND' and result['recognition']['accepted_label'] is None
 assert request('empty authoritative sentence','GET','/sentence',200,a)['sentence']==''
 request('clear','POST','/clear',200,a,data=b'')
 assert request('other session isolation','GET','/sentence',200,b)['sentence']==''
 for session in list(sessions):
  request('session deletion','DELETE','/sessions/current',200,session);sessions.remove(session)
  request('deleted session rejected','GET','/sentence',404,session)
finally:
 for session in sessions:
  try:request('finally cleanup','DELETE','/sessions/current',200,session)
  except Exception:pass
 Path('reports/stage-h-v1/http-tests.json').write_text(json.dumps(cases,indent=2)+'\n')
print('Passed live HTTP checks:',len(cases))
