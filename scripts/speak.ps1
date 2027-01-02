# Speaks lines to WAV files with the voices Windows has built in, for the
# playthrough video's soundtrack (scripts/record-playthrough.cjs).
# Input: a UTF-8 JSON file, [{text,voice,pitch,rate,file}]. voice is a regular
# expression on the voice's name; pitch and rate are as in the browser (1 = normal).
param([string]$list)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
[void][Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime]
$asTask=([System.WindowsRuntimeSystemExtensions].GetMethods()|Where-Object{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'})[0]
function Wait-Result($op,$type){$t=$asTask.MakeGenericMethod($type).Invoke($null,@($op));$t.Wait();$t.Result}
$all=[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices|Where-Object{$_.Language -like 'zh*'}
if(-not $all){throw 'no Chinese voice installed'}
$lines=Get-Content -Raw -Encoding UTF8 $list|ConvertFrom-Json
foreach($line in $lines){
 $synth=New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
 $voice=$all|Where-Object{$_.DisplayName -match $line.voice}|Select-Object -First 1
 if(-not $voice){$voice=$all|Select-Object -First 1}
 $synth.Voice=$voice
 $synth.Options.AudioPitch=[Math]::Min(2,[Math]::Max(0,[double]$line.pitch))
 $synth.Options.SpeakingRate=[Math]::Min(3,[Math]::Max(.5,[double]$line.rate))
 $stream=Wait-Result ($synth.SynthesizeTextToStreamAsync($line.text)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
 $reader=New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
 [void](Wait-Result ($reader.LoadAsync([uint32]$stream.Size)) ([uint32]))
 $bytes=New-Object byte[] ([int]$stream.Size);$reader.ReadBytes($bytes)
 [IO.File]::WriteAllBytes($line.file,$bytes)
 Write-Output "$($voice.DisplayName) $($line.file)"
}
