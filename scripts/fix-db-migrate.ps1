$ErrorActionPreference = "Stop"
Write-Host "=== Ace Gear Store - Supabase Migration and Seed Repair ===" -ForegroundColor Cyan

if (-not (Test-Path -LiteralPath ".env")) {
    throw ".env file not found! Run from the root of ace-gear-store."
}

$migDir = "src\cms\migrations"
$baseFiles = @(Get-ChildItem -LiteralPath $migDir -Filter "*base_payload_tables.ts" -ErrorAction SilentlyContinue)

if ($baseFiles.Count -eq 0) {
    Write-Host "[1/5] Generating base_payload_tables migration from Payload collections..." -ForegroundColor Yellow
    pnpm payload migrate:create base_payload_tables
    if ($LASTEXITCODE -ne 0) { throw "migrate:create failed. Check DATABASE_URL in .env." }
    $baseFiles = @(Get-ChildItem -LiteralPath $migDir -Filter "*base_payload_tables.ts")
}

$baseFile = $baseFiles | Sort-Object Name | Select-Object -First 1
$baseModule = $baseFile.BaseName
Write-Host "[2/5] Ordering migrations: $baseModule -> 0001_initial_schema" -ForegroundColor Yellow

$lines = @(
    ('import * as basePayloadTables from "./' + $baseModule + '";'),
    'import * as migration0001 from "./0001_initial_schema";',
    '',
    'export const migrations = [',
    ('  { up: basePayloadTables.up, down: basePayloadTables.down, name: "' + $baseModule + '" },'),
    '  { up: migration0001.up, down: migration0001.down, name: "0001_initial_schema" },',
    '];'
)
$indexContent = ($lines -join "`n") + "`n"
[System.IO.File]::WriteAllText((Join-Path (Get-Location) "$migDir\index.ts"), $indexContent, (New-Object System.Text.UTF8Encoding($false)))

Write-Host "[3/5] Running pnpm db:migrate..." -ForegroundColor Yellow
pnpm db:migrate
if ($LASTEXITCODE -ne 0) {
    Write-Host "db:migrate exited with error! Copy the SQL error above and share it." -ForegroundColor Red
    exit 1
}

Write-Host "[4/5] Generating Payload types and Admin importMap..." -ForegroundColor Yellow
pnpm generate:types
pnpm generate:importmap

Write-Host "[5/5] Seeding initial catalog, brands, and settings..." -ForegroundColor Yellow
pnpm seed
if ($LASTEXITCODE -ne 0) {
    Write-Host "Seed encountered an error. Check output above." -ForegroundColor Red
    exit 1
}

Write-Host "Done! All tables migrated and seeded. Run 'pnpm dev' now." -ForegroundColor Green
