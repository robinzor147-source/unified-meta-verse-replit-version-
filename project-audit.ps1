$OutputDir = ".\PROJECT_AUDIT"

if (Test-Path $OutputDir) {
    Remove-Item $OutputDir -Recurse -Force
}

New-Item -ItemType Directory -Path $OutputDir | Out-Null

# 1. شجرة المشروع
tree /F /A > "$OutputDir\01_PROJECT_TREE.txt"

# 2. جميع الملفات
Get-ChildItem -Recurse -File |
Select-Object FullName, Length |
Sort-Object FullName |
Out-File "$OutputDir\02_ALL_FILES.txt"

# 3. ملفات JS/TS
Get-ChildItem -Recurse -Include *.ts,*.tsx,*.js,*.jsx -File |
Select FullName |
Out-File "$OutputDir\03_SOURCE_FILES.txt"

# 4. Routes / APIs
Get-ChildItem -Recurse -Include *.ts,*.tsx |
Select-String -Pattern "router\.get|router\.post|router\.put|router\.patch|router\.delete|app\.use" |
Out-File "$OutputDir\04_ROUTES.txt"

# 5. Components
Get-ChildItem -Recurse -Include *.tsx |
Select FullName |
Out-File "$OutputDir\05_COMPONENTS.txt"

# 6. Schemas
Get-ChildItem -Recurse -Include *schema*.ts |
Select FullName |
Out-File "$OutputDir\06_SCHEMAS.txt"

# 7. Stores
Get-ChildItem -Recurse -Include *store*.ts,*Store*.ts |
Select FullName |
Out-File "$OutputDir\07_STORES.txt"

# 8. Git Status
git status > "$OutputDir\08_GIT_STATUS.txt"

# 9. Branches
git branch -a > "$OutputDir\09_GIT_BRANCHES.txt"

# 10. History
git log --oneline --graph --decorate --all > "$OutputDir\10_GIT_HISTORY.txt"

# 11. Remotes
git remote -v > "$OutputDir\11_GIT_REMOTES.txt"

# 12. package.json files
Get-ChildItem -Recurse package.json |
ForEach-Object {
    "`n==================================" >> "$OutputDir\12_PACKAGES.txt"
    $_.FullName >> "$OutputDir\12_PACKAGES.txt"
    "==================================" >> "$OutputDir\12_PACKAGES.txt"
    Get-Content $_.FullName >> "$OutputDir\12_PACKAGES.txt"
}

# 13. Stats
$files = Get-ChildItem -Recurse -File
$totalFiles = $files.Count
$totalSize = ($files | Measure-Object Length -Sum).Sum

@"
PROJECT STATISTICS

Total Files: $totalFiles
Total Size (MB): $([math]::Round($totalSize / 1MB,2))
Generated: $(Get-Date)
"@ > "$OutputDir\13_PROJECT_STATS.txt"

Write-Host ""
Write-Host "PROJECT AUDIT GENERATED SUCCESSFULLY"
Write-Host "Location: $OutputDir"
Write-Host ""