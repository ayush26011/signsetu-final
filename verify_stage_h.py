"""Finalize Stage H evidence without touching original application or earlier reports."""
from pathlib import Path
import csv,hashlib,json,shutil,statistics,subprocess,collections
ROOT=Path(__file__).resolve().parent
OUT=ROOT/'reports/stage-h-v1'
BACKUP=Path('/Users/ayushtiwari/signsetu-stage-h-backups/20261128T193700Z')

def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def stats(values):
 values=sorted(values)
 if not values:return None
 return {'n':len(values),'min':values[0],'median':statistics.median(values),'mean':statistics.mean(values),'max':values[-1]}
def main():
 logs={'frontend-tests.log':'frontend-tests','backend-tests.log':'backend-tests','additional-tests.log':'additional-tests',
       'mocked-browser.log':'mocked-browser','native-browser.log':'native-browser','native-speech.log':'native-speech',
       'profile.log':'profile','http.log':'http','lint-all.json':'lint-all','lint-targeted.log':'lint-targeted','build.log':'build'}
 for name,source in logs.items():
  suffix='json' if source=='lint-all' else 'log'
  shutil.copyfile('/tmp/signsetu-stage-h-'+source+'.'+suffix,OUT/name)
 assert 'pass 28' in (OUT/'frontend-tests.log').read_text() and 'fail 0' in (OUT/'frontend-tests.log').read_text()
 assert 'pass 1' in (OUT/'additional-tests.log').read_text() and 'fail 0' in (OUT/'additional-tests.log').read_text()
 assert 'Ran 75 tests' in (OUT/'backend-tests.log').read_text() and (OUT/'backend-tests.log').read_text().rstrip().endswith('OK')
 assert 'built in' in (OUT/'build.log').read_text() and not (OUT/'lint-targeted.log').read_text().strip()
 manifest=json.loads((BACKUP/'manifest.json').read_text());repos=[];protected={}
 for i,repo in enumerate(manifest):
  root=Path(repo['root'])
  for name,digest in repo['files'].items():
   assert sha(BACKUP/str(i)/name)==digest,('Backup mismatch',name)
   assert sha(root/name)==digest,('Original file modified',root,name)
   if i==1 and name in ('sign_data.csv','sign_model.pkl','label_encoder.pkl'):
    protected[name]={'before':digest,'after':sha(root/name),'unchanged':True}
  repos.append({'root':str(root),'original_files_verified':len(repo['files']), 'modified_original_files':[],
               'git_before':repo['git_status'],'git_after':subprocess.check_output(['git','status','--short'],cwd=root,text=True)})
 live=json.loads((OUT/'live-browser.json').read_text());physical=live['physical'];requests=[r for r in physical['requests'] if r['path']=='/predict']
 successful=[r for r in requests if r.get('http')==200]
 assert len(successful)==20 and physical['tracksReleased'] and physical['preview']['readyState']==4
 assert live['recovery']['offlineStopped'] and live['recovery']['recovered'] and live['recovery']['tracksReleased']
 mock=json.loads((OUT/'browser-tests.json').read_text());assert mock['passed']==8
 http=json.loads((OUT/'http-tests.json').read_text());assert len(http)==23 and all(r['pass'] for r in http)
 speech=json.loads((OUT/'native-speech.json').read_text());assert speech['speech']['events']==['start','end']
 lint=json.loads((OUT/'lint-all.json').read_text());rules=collections.Counter(m.get('ruleId') for f in lint for m in f['messages'])
 with (Path(manifest[1]['root'])/'data/clean/legacy-v1/samples.csv').open() as f:records=list(csv.DictReader(f))
 labels=sorted({r['label'] for r in records})
 per_label=[{'label':label,'existing_dataset_samples':sum(r['label']==label for r in records),
             'controlled_demonstrations':0,'current_live_raw_predictions':sum(r.get('body',{}).get('label')==label for r in requests),
             'current_live_accepted_events':sum(r.get('body',{}).get('recognition',{}).get('accepted_label')==label for r in requests),
             'ground_truth_available':False,'recognition_correctness':'NOT_TESTED','accuracy':None} for label in labels]
 processes=subprocess.check_output(['ps','-p','61709,27581','-o','pid,lstart,pcpu,rss,command'],text=True)
 assert '61709' in processes and '27581' in processes
 created=sorted(str(p.relative_to(ROOT)) for folder in ('tests','reports/stage-h-v1') for p in (ROOT/folder).rglob('*')
                if p.is_file() and '__pycache__' not in p.parts and str(p.relative_to(ROOT)) not in manifest[0]['files'])
 report={'stage':'H','date_local':'2026-11-29 Asia/Kolkata','status':'VALIDATION_REPORTED_WITH_BLOCKERS','deployment_ready':False,
  'complete_physical_supported_sign_workflow_verified':False,'production_artifacts':protected,
  'backup_manifest':str(BACKUP/'manifest.json'),'backup_manifest_sha256':sha(BACKUP/'manifest.json'),'backup_verified':True,
  'repositories':repos,'modified_existing_files':[],'created_files':sorted(set(created+['verify_stage_h.py','reports/stage-h-v1/verification.json'])),
  'tests':{'backend_automated':{'passed':75,'failed':0,'stages':{'B':13,'C':11,'E':21,'F':30}},
           'frontend_automated_regressions':{'passed':28,'failed':0},'additional_h_automated':{'passed':1,'failed':0},
           'mocked_browser_scenarios':{'passed':8,'failed':0},'live_http':{'passed':23,'failed':0},
           'skipped':[{'stage':'D','count':12,'reason':'Training in setup/experiment forbidden; frozen artifact integrity checked instead.'}],
           'build':'passed with existing large-bundle warnings','targeted_lint':'passed',
           'repository_lint':{'status':'failed on pre-existing issues','errors':sum(f['errorCount'] for f in lint),'by_rule':dict(rules)}},
  'physical_camera':{'source':'native getUserMedia; browser grant, no fake device','preview':physical['preview'],
        'requests':len(requests),'successful':len(successful),'unexpected_failure_rate':(len(requests)-len(successful))/len(requests),
        'statuses':dict(collections.Counter(r.get('body',{}).get('status') for r in requests)),
        'ground_truth':'No labeled supported gesture demonstrated','tracks_released':physical['tracksReleased'],
        'manual_permission_prompt_verified':False,'frames_saved':False},
  'per_label_observations':per_label,'dataset':{'rows':len(records),'classes':len(labels),'schema':records[0]['schema_version'],'feature_count':42},
  'performance':{'browser_capture_draw_ms':stats(physical['drawMs']),'browser_jpeg_encode_ms':stats(physical['encodeMs']),
        'live_api_response_header_ms':stats([r['ms'] for r in successful]),
        'effective_upload_fps':(len(requests)-1)*1000/(requests[-1]['started']-requests[0]['started']),
        'total_supported_sign_acceptance_latency_ms':None,'acceptance_latency_reason':'No verified supported sign accepted',
        'isolated_profile':'profile.json','resource_snapshots':live['resources'],'long_duration_memory_leak_test':False},
  'speech':{'native_diagnostic':speech,'accepted_event_deduplication':'mocked React/controller tests passed',
            'actual_accepted_sign_to_audible_output_verified':False,'human_audibility_confirmed':False,
            'initial_programmatic_probe':live['speech']},
  'real_network_recovery':live['recovery'],'server_processes':processes,'servers_restarted':False,
  'models_trained':False,'training_samples_collected':False,'model_promoted':False,'threshold_changed':False,'deployed':False,
  'blockers':['All six known-gesture acceptance trials lack labeled demonstrations.',
              'Full accepted-sign to sentence to audible speech is not verified with physical gestures.',
              'Actual no-hand upload rate ~5.67 FPS below target; historical multi-second hand/startup latency remains incompletely attributed.',
              'Production deployment configuration, multiworker state and pre-existing global lint issues remain unresolved.'],
  'report_sha256':sha(OUT/'STAGE_H_REPORT.md')}
 (OUT/'verification.json').write_text(json.dumps(report,indent=2,sort_keys=True)+'\n')
 subprocess.run(['git','diff','--check'],cwd=ROOT,check=True)
 print(json.dumps({'status':report['status'],'original_files_unchanged':sum(r['original_files_verified'] for r in repos),'native_frames':20,'deployment_ready':False},indent=2))

if __name__=='__main__':main()
