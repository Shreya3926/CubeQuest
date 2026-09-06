$url = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
$out = 'public/models/hand_landmarker.task'
Write-Host 'Downloading hand_landmarker.task...'
Invoke-WebRequest -Uri $url -OutFile $out -TimeoutSec 90
$mb = [math]::Round((Get-Item $out).Length / 1MB, 1)
Write-Host "Done: $mb MB saved to $out"
