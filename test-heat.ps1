$ErrorActionPreference='Stop'
$jdk=(Get-ChildItem android/tools/jdk* -Directory|Select-Object -First 1).FullName+'\bin'
New-Item -ItemType Directory -Force android/build/thermal-tests | Out-Null
& "$jdk\javac.exe" -encoding UTF-8 -d android/build/thermal-tests android/src/HeatPolicy.java HeatPolicyTest.java
if($LASTEXITCODE){throw 'Thermal test compilation failed'}
& "$jdk\java.exe" -classpath android/build/thermal-tests app.allforone.host.HeatPolicyTest
if($LASTEXITCODE){throw 'Android heat policy check failed'}
