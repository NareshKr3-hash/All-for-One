"""Normalize nested asset names written by Windows aapt2, before alignment/signing."""
import zipfile,sys,os
from pathlib import Path
apk=Path(sys.argv[1])
tmp=apk.with_suffix('.normalized.apk')
seen=set()
with zipfile.ZipFile(apk) as original,zipfile.ZipFile(tmp,'w') as normalized:
 for info in original.infolist():
  name=info.orig_filename.replace('\\','/')
  if name in seen:raise ValueError('Duplicate '+name)
  seen.add(name)
  data=original.read(info)
  info.filename=name
  normalized.writestr(info,data)
with zipfile.ZipFile(tmp) as check:
 assert not any('\\' in f.orig_filename for f in check.infolist())
 assert 'assets/lan340/tv.apk' not in check.namelist()
 for n in ['welcome.html','themes.js','lg.ipk','samsung.zip']:
  key='assets/lan340/'+n
  assert check.read(key)==Path(key).read_bytes()
os.replace(tmp,apk)
print('PASS packaged Android portal and installers')
