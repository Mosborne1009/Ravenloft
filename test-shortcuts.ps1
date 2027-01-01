param([ValidatePattern('^Campaign-\d+-\d+-characters$')][string]$Name,[switch]$Check)
$ErrorActionPreference='Stop'
    $s=ConvertTo-SecureString ((Get-Content -Raw -LiteralPath "$PSScriptRoot/$Name.dpapi").Trim()) | ConvertFrom-SecureString -AsPlainText
    $url=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($s)) | ConvertFrom-Json
    if($url -notmatch '^https://ayalciobotaru.github.io/Ravenloft-test/\?g=[a-f0-9]{32}#dm=[a-f0-9]{48}$'){throw 'Invalid URL'}
    $edge=Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Microsoft/Edge/Application/msedge.exe'
    if($Check){return}
    & $edge ("--user-data-dir="+$PSScriptRoot+"/profile-$Name") '--no-first-run' $url
