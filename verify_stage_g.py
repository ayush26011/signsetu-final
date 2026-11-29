"""Read-only original-file audit plus Stage G report generation; no training/server restart."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import urllib.request
import urllib.error

ROOT=Path(__file__).resolve().parent
BACKUP=Path('/Users/ayushtiwari/signsetu-stage-g-backups/20261128T190801Z')
OUT=ROOT/'reports/stage-g-v1'

def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    logs={'frontend-tests.txt':'tests','backend-regressions.txt':'backend-regression',
          'browser-tests.txt':'browser','build.txt':'build','targeted-lint.txt':'target-lint',
          'lint-before.txt':'lint-before','lint-after.txt':'lint-after'}
    for destination,source in logs.items():
        shutil.copyfile('/tmp/signsetu-stage-g-'+source+'.log',OUT/destination)
    frontend=(OUT/'frontend-tests.txt').read_text()
    assert 'tests 25' in frontend and 'pass 25' in frontend and 'fail 0' in frontend
    backend=(OUT/'backend-regressions.txt').read_text()
    assert 'Ran 75 tests' in backend and backend.rstrip().endswith('OK')
    browser=json.loads((OUT/'browser-tests.json').read_text());assert browser['passed']==8
    assert (OUT/'targeted-lint.txt').read_text().strip()==''
    assert 'built in' in (OUT/'build.txt').read_text()
    manifest=json.loads((BACKUP/'manifest.json').read_text())
    repositories=[];protected={};modified={}
    for index,repo in enumerate(manifest):
        root=Path(repo['root']);differences=[]
        for name,before in repo['files'].items():
            assert sha(BACKUP/str(index)/name)==before,('Backup mismatch',name)
            after=sha(root/name)
            if after!=before:
                assert index==0 and name=='src/pages/LiveDetection.jsx',('Unexpected modification',root,name)
                differences.append(name);modified[name]={'before':before,'after':after}
            if index==1 and name in ('sign_data.csv','sign_model.pkl','label_encoder.pkl'):
                protected[name]={'before':before,'after':after,'unchanged':before==after}
        repositories.append({'root':str(root),'verified_original_files':len(repo['files']),
            'original_files_changed':differences,'git_status_before':repo['git_status'],
            'git_status_after':subprocess.check_output(['git','status','--short'],cwd=root,text=True)})
    previous=(BACKUP/'0/src/pages/LiveDetection.jsx').read_text();current=(ROOT/'src/pages/LiveDetection.jsx').read_text()
    assert previous[previous.index('      <style>'):]==current[current.index('      <style>'):]
    assert 'src="/video"' not in current
    processes=subprocess.check_output(['ps','-p','25295,27581','-o','pid,lstart,command'],text=True)
    assert '25295' in processes and '27581' in processes
    ports=subprocess.check_output(['lsof','-nP','-iTCP:5002','-iTCP:5175','-sTCP:LISTEN'],text=True)
    try:
        with urllib.request.urlopen('http://127.0.0.1:5002/health',timeout=3) as result: health=result.status
    except urllib.error.HTTPError as error: health=error.code
    except OSError: health='unreachable'
    created=sorted([str(p.relative_to(ROOT)) for folder in ('src/detection','tests','reports/stage-g-v1')
                    for p in (ROOT/folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts]
                    +['verify_stage_g.py','reports/stage-g-v1/verification.json'])
    verification={'stage':'G','date_local':'2026-11-29 Asia/Kolkata',
        'tests':{'frontend_api_controller_contract':{'passed':25,'failed':0},
            'backend_regressions':{'passed':75,'failed':0},'react_browser':browser,
            'stage_d_training_tests':'12 not rerun; model fitting prohibited, frozen artifact hashes checked in backend regression',
            'existing_frontend_suite':'No test script/suite existed before Stage G'},
        'build':'passed; existing large chunk warnings','targeted_lint':'passed',
        'repository_lint':{'before_errors':81,'after_errors':79,'status':'fails on pre-existing unrelated issues'},
        'modified_existing_files':modified,'created_files':sorted(set(created)),
        'production_artifacts':protected,'repositories':repositories,
        'backup_manifest':str(BACKUP/'manifest.json'),'backup_manifest_sha256':sha(BACKUP/'manifest.json'),
        'backup_verified':True,'source_hashes':{str(p.relative_to(ROOT)):sha(p) for folder in ('src/detection','tests') for p in (ROOT/folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts},
        'ui_preservation':{'styles_and_unrelated_files_hash_verified':True,'scanning_animation_exact_match':True,
            'desktop_inspected':'1280x900, mocked camera/API screenshot','physical_responsive_testing':False},
        'server_processes':processes,'server_ports':ports,'running_backend_health_http_status':health,
        'servers_restarted':False,'deployed':False,'models_trained':False,'webcam_samples_collected':False,
        'dependency_versions_changed':False,'backend_sources_changed':False,'physical_webcam_verified':False,
        'api_base':'VITE_SIGNSETU_API_URL override; development current hostname port 5002; production same origin',
        'endpoints':['GET /health','POST /sessions','GET /sessions/current','POST /predict','GET /sentence','POST /clear','DELETE /sessions/current'],
        'limitations':['Live E/F backend is not activated; requires later controlled restart.',
            'No physical webcam or real recognition accuracy/FPS test.',
            'Existing global lint errors and bundle warnings remain.',
            'Learning page remains outside Live Detection integration scope.',
            'Session cleanup falls back to backend TTL when network unavailable.']}
    (OUT/'verification.json').write_text(json.dumps(verification,indent=2,sort_keys=True)+'\n')
    subprocess.run(['git','diff','--check'],cwd=ROOT,check=True)
    print(json.dumps({'protected_original_files':sum(r['verified_original_files'] for r in repositories),
        'production_artifacts_unchanged':True,'running_backend_health':health,'modified':list(modified)},indent=2))

if __name__=='__main__': main()
