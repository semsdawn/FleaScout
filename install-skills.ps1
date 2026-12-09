<#
.SYNOPSIS
    FleaScout 跨 Agent 平台一键安装脚本（Windows PowerShell）
    默认安装到「项目级」目录，支持自动探测或显式指定 Agent 平台（dsh / claude / cursor / codex / agents / antigravity / windsurf）。
.EXAMPLE
    # 默认：自动探测当前项目已有 Agent 目录（无则回退 .agents\skills），安装到项目级（推荐）
    .\install-skills.ps1

    # 指定目标项目与 Agent 平台
    .\install-skills.ps1 -ProjectDir "D:\my-workspace" -Agent dsh
    .\install-skills.ps1 -ProjectDir "D:\my-workspace" -Agent claude
    .\install-skills.ps1 -ProjectDir "D:\my-workspace" -Agent cursor
    .\install-skills.ps1 -ProjectDir "D:\my-workspace" -Agent antigravity

    # 自定义相对 Skill 目录
    .\install-skills.ps1 -ProjectDir "D:\my-workspace" -SkillRoot ".custom\skills"

    # 可选：显式安装到全局目录（不作为默认推荐）
    .\install-skills.ps1 -Agent dsh -Global
#>
param(
    [string]$ProjectDir = (Get-Location).Path,
    [ValidateSet("auto", "dsh", "claude", "cursor", "codex", "agents", "antigravity", "windsurf")]
    [string]$Agent = "auto",
    [string]$SkillRoot = "",
    [switch]$Global,
    [string]$TargetDir = "",
    [string[]]$Only = @()
)

$ErrorActionPreference = "Stop"

$SourceRoot = Join-Path $PSScriptRoot "skills"
if (-not (Test-Path $SourceRoot)) {
    throw "未找到 skills 源目录: $SourceRoot"
}

$agentMap = @{
    "dsh"         = ".dsh\skills"
    "claude"      = ".claude\skills"
    "cursor"      = ".cursor\skills"
    "codex"       = ".agents\skills"
    "agents"      = ".agents\skills"
    "antigravity" = ".agent\skills"
    "windsurf"    = ".windsurf\skills"
}

if ([string]::IsNullOrWhiteSpace($SkillRoot)) {
    if ($Agent -ne "auto") {
        $SkillRoot = $agentMap[$Agent]
    } else {
        $probeBase = if ($Global) { $HOME } else { $ProjectDir }
        $candidates = @(
            @{ name = "dsh";         dir = ".dsh";      root = ".dsh\skills" },
            @{ name = "claude";      dir = ".claude";   root = ".claude\skills" },
            @{ name = "cursor";      dir = ".cursor";   root = ".cursor\skills" },
            @{ name = "antigravity"; dir = ".agent";    root = ".agent\skills" },
            @{ name = "agents";      dir = ".agents";   root = ".agents\skills" },
            @{ name = "windsurf";    dir = ".windsurf"; root = ".windsurf\skills" }
        )
        $detected = $null
        foreach ($c in $candidates) {
            if (Test-Path (Join-Path $probeBase $c.dir)) {
                $detected = $c
                break
            }
        }
        if ($detected) {
            $SkillRoot = $detected.root
            Write-Host "[INFO] 自动探测到 Agent 目录: $($detected.name) -> $SkillRoot" -ForegroundColor Cyan
        } else {
            $SkillRoot = ".agents\skills"
            Write-Host "[INFO] 未探测到已有 Agent 目录，默认使用通用标准目录: $SkillRoot（可用 -Agent dsh/claude/cursor/antigravity 指定）" -ForegroundColor Cyan
        }
    }
}

if ([string]::IsNullOrWhiteSpace($TargetDir)) {
    if ($Global) {
        $TargetDir = Join-Path $HOME $SkillRoot
    } else {
        $TargetDir = Join-Path $ProjectDir $SkillRoot
    }
}

if (-not (Test-Path $TargetDir)) {
    New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
    Write-Host "[INFO] 已创建目标目录: $TargetDir" -ForegroundColor Cyan
}

$skillDirs = Get-ChildItem -Path $SourceRoot -Directory
if ($Only.Count -gt 0) {
    $skillDirs = $skillDirs | Where-Object { $Only -contains $_.Name }
}

$installed = 0
foreach ($dir in $skillDirs) {
    $dest = Join-Path $TargetDir $dir.Name
    if (Test-Path $dest) {
        Remove-Item -Path $dest -Recurse -Force
    }
    Copy-Item -Path $dir.FullName -Destination $dest -Recurse -Force
    Write-Host "[OK] 已安装 Skill: $($dir.Name) -> $dest" -ForegroundColor Green
    $installed++
}

$scopeLabel = if ($Global) { "全局（Global）" } else { "项目级（Project，推荐）" }
Write-Host "`n✅ FleaScout 安装完成！共安装 $installed 个 Skill（范围：$scopeLabel -> $TargetDir）。" -ForegroundColor Yellow
Write-Host "⚠️  使用前请确保：" -ForegroundColor Cyan
Write-Host "   1. 已安装并启动 ego lite 浏览器，且当前 Agent 已加载 /ego-browser skill；"
Write-Host "   2. 已在 ego lite 浏览器中手动登录需要搜索的目标平台（闲鱼必须登录；Carousell/Price/eBay 建议登录）。"
