<#
.SYNOPSIS
    FleaScout 一键安装脚本（Windows PowerShell）
    默认安装到「项目级」目录（<ProjectDir>\.dsh\skills），推荐优先使用项目级安装以避免污染全局环境。
.EXAMPLE
    # 默认安装到当前工作目录的 .\.dsh\skills（推荐）
    .\install-skills.ps1

    # 安装到指定项目的 .dsh\skills
    .\install-skills.ps1 -ProjectDir "D:\my-shopping-workspace"

    # 若你的 Agent 读取项目级 .agents\skills
    .\install-skills.ps1 -SkillRoot ".agents\skills"

    # 可选：显式安装到全局 ~/.dsh/skills（不作为默认推荐）
    .\install-skills.ps1 -Global
#>
param(
    [string]$ProjectDir = (Get-Location).Path,
    [string]$SkillRoot = ".dsh\skills",
    [switch]$Global,
    [string]$TargetDir = "",
    [string[]]$Only = @()
)

$ErrorActionPreference = "Stop"

$SourceRoot = Join-Path $PSScriptRoot "skills"
if (-not (Test-Path $SourceRoot)) {
    throw "未找到 skills 源目录: $SourceRoot"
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
Write-Host "`n✅ FleaScout 安装完成！共安装 $installed 个 Skill（范围：$scopeLabel）。" -ForegroundColor Yellow
Write-Host "⚠️  使用前请确保：" -ForegroundColor Cyan
Write-Host "   1. 已安装并启动 ego lite 浏览器，且当前 Agent 已加载 /ego-browser skill；"
Write-Host "   2. 已在 ego lite 浏览器中手动登录需要搜索的目标平台（如闲鱼、Carousell、eBay 等）。"
