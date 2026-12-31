# Run from the project root with Python, osmium 4.4.0 and networkx 3.7.
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path .research | Out-Null
$source = ".research/south.pbf"
if (!(Test-Path -LiteralPath $source)) {
  curl.exe -fLsS -o $source https://download.geofabrik.de/asia/india/southern-zone/southern-zone-261230.osm.pbf
  if ($LASTEXITCODE) { throw "Extract unavailable. Obtain the archived snapshot." }
}
if ((Get-FileHash $source).Hash -ne "FA9957E8DB205FAA9D6752A872CE5EA097580E45E366F0A08E93FE0BA291501F") {
  throw "Unexpected snapshot. Check the PBF before rebuilding."
}
py -3 scripts/madurai_clip.py $source .research/mdu.json
if ($LASTEXITCODE) { throw "Clip failed" }
py -3 scripts/madurai_build.py .research/mdu.json
if ($LASTEXITCODE) { throw "Build failed" }
node scripts/madurai-landmarks.mjs
if ($LASTEXITCODE) { throw "Landmark verification failed" }
