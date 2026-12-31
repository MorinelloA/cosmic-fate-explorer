<#
.SYNOPSIS
    Works on the kernel. Everything runs in the toolchain image, so Docker is all that has to be installed.

.DESCRIPTION
    .\dev.ps1 check             tries all proofs about the kernel, in seconds. A pass is no verdict yet
    .\dev.ps1 check age         the same, for the functions whose names begin like that
    .\dev.ps1 build             builds the programs with a verdict, and runs the probe
    .\dev.ps1 ask "age ..."     puts a question to the kernel. docs/claims.md has examples
    .\dev.ps1 shell             opens a shell in the image
    .\dev.ps1 ci                does what GitHub does, from nothing: 'ci proofs', 'ci kernel' or both
    .\dev.ps1 review            writes kernel/reviewed as it should be now. Read the difference before you commit it
    .\dev.ps1 stop              stops the container that all commands but ci use, and keeps its state
    .\dev.ps1 clean             stops it and deletes its state

    The first build, ask or review takes about ten minutes, and ask shows nothing meanwhile. ci takes about 25 each time.
#>
param(
    [Parameter(Mandatory, Position = 0)]
    [ValidateSet('check', 'build', 'ask', 'shell', 'ci', 'review', 'stop', 'clean')]
    [string] $Command,

    [Parameter(Position = 1)]
    [string] $What
)

$ErrorActionPreference = 'Stop'
$name = 'cosmic-fate'    # of the container, and of the volume with its state
$image = (Get-Content "$PSScriptRoot/toolchain/IMAGE" -Raw).Trim()

# All commands but `ci` keep a container running, so that Bazel doesn't have to start each time. Another clone of this
# repository needs its own.
function Start-Container {
    $running = docker ps --quiet --filter "name=^$name$"
    if ($running -and (docker inspect --format '{{.Config.Image}} {{.Config.Labels.folder}}' $running) -eq "$image $PSScriptRoot") { return }
    $old = docker ps --all --quiet --filter "name=^$name$"
    if ($old) { docker rm --force $old | Out-Null }
    docker run --detach --init --name $name --label "folder=$PSScriptRoot" --network none --volume "${name}:/root/.cache" `
        --volume "${PSScriptRoot}:/repo" --workdir /repo/kernel $image sleep infinity | Out-Null
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
}

switch ($Command) {
    'check' {
        Start-Container
        $only = if ($What) { '--', '--only', $What }
        docker exec $name bazel run --noshow_progress --ui_event_filters=-info //:kernel.dev @only
    }
    'build' {
        Start-Container
        docker exec $name bazel build //cli
        if ($LASTEXITCODE) { exit $LASTEXITCODE }
        docker exec $name bazel run //probe
        Write-Host "The probe ended with $LASTEXITCODE. It should be 42."
        exit [int]($LASTEXITCODE -ne 42)
    }
    'ask' {
        Start-Container
        $What | docker exec --interactive $name bazel run --noshow_progress --ui_event_filters=-info --show_result=0 //cli
    }
    'shell' {
        Start-Container
        docker exec --interactive --tty $name bash
    }
    'ci' {
        foreach ($job in $(if ($What) { $What } else { 'proofs', 'kernel' })) {
            # The same command as in .github/workflows/checks.yml
            docker run --rm --network none --volume "${PSScriptRoot}:/repo:ro" $image python3 tools/guard $job
            if ($LASTEXITCODE) { exit $LASTEXITCODE }
        }
    }
    'review' {
        Start-Container
        docker exec --workdir /repo $name python3 tools/guard review
        if ($LASTEXITCODE) { exit $LASTEXITCODE }
        git -C $PSScriptRoot diff --stat -- kernel/reviewed
    }
    'stop' { docker rm --force $name }
    'clean' {
        docker rm --force $name
        docker volume rm $name
    }
}
exit $LASTEXITCODE
