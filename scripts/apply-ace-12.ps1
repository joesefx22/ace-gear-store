$ErrorActionPreference = "Stop"
Write-Host "=== Ace Gear Store - ACE-12 Full Repair (Sticky Hero + UTF-8 + Auth + React 19) ===" -ForegroundColor Cyan

$root = (Get-Location).ProviderPath
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

# 1) Fix React 19 <script> error in src/components/layout/head.tsx using UTF-8
$headPath = Join-Path $root "src\components\layout\head.tsx"
if (Test-Path -LiteralPath $headPath) {
    $headTxt = [System.IO.File]::ReadAllText($headPath, [System.Text.Encoding]::UTF8)
    if ($headTxt -notmatch 'from "next/script"') {
        $headTxt = 'import Script from "next/script";' + "`n" + $headTxt
    }
    $headTxt = [regex]::Replace(
        $headTxt,
        '<script\s+id="ace-theme-init"\s+dangerouslySetInnerHTML=\{\{\s*__html:\s*themeInitScript\s*\}\}\s*/>',
        '<Script id="ace-theme-init" strategy="beforeInteractive">{themeInitScript}</Script>'
    )
    [System.IO.File]::WriteAllText($headPath, $headTxt, $utf8NoBom)
    Write-Host "[1/6] Patched src/components/layout/head.tsx (React 19 next/script fix)" -ForegroundColor Green
}

# 2) Ensure src/app/(app)/[locale]/layout.tsx never breaks position:sticky with overflow-hidden
$layoutPath = Join-Path $root "src\app\(app)\[locale]\layout.tsx"
if (Test-Path -LiteralPath $layoutPath) {
    $layoutTxt = [System.IO.File]::ReadAllText($layoutPath, [System.Text.Encoding]::UTF8)
    $layoutTxt = $layoutTxt.Replace("overflow-x-hidden", "overflow-x-clip")
    [System.IO.File]::WriteAllText($layoutPath, $layoutTxt, $utf8NoBom)
    Write-Host "[2/6] Verified layout.tsx uses overflow-x-clip (position:sticky safe)" -ForegroundColor Green
}

# 3) Increase DATABASE_POOL_MAX to 6 in .env & timeout to 30000ms in payload.config.ts
$envPath = Join-Path $root ".env"
if (Test-Path -LiteralPath $envPath) {
    $envTxt = [System.IO.File]::ReadAllText($envPath, [System.Text.Encoding]::UTF8)
    if ($envTxt -match '(?m)^DATABASE_POOL_MAX=.*$') {
        $envTxt = [regex]::Replace($envTxt, '(?m)^DATABASE_POOL_MAX=.*$', 'DATABASE_POOL_MAX=6')
    } else {
        $envTxt = $envTxt.TrimEnd() + "`nDATABASE_POOL_MAX=6`n"
    }
    [System.IO.File]::WriteAllText($envPath, $envTxt, $utf8NoBom)
    Write-Host "[3/6] Set DATABASE_POOL_MAX=6 in .env (prevents cold-start query timeouts)" -ForegroundColor Green
}

$cfgPath = Join-Path $root "src\payload.config.ts"
if (Test-Path -LiteralPath $cfgPath) {
    $cfgTxt = [System.IO.File]::ReadAllText($cfgPath, [System.Text.Encoding]::UTF8)
    $cfgTxt = $cfgTxt.Replace("connectionTimeoutMillis: 20000", "connectionTimeoutMillis: 30000")
    $cfgTxt = $cfgTxt.Replace("idleTimeoutMillis: 15000", "idleTimeoutMillis: 20000")
    [System.IO.File]::WriteAllText($cfgPath, $cfgTxt, $utf8NoBom)
}

# 4) Delete stale .next Turbopack cache (fixes hydration mismatch & old login page!)
$nextDir = Join-Path $root ".next"
if (Test-Path -LiteralPath $nextDir) {
    Write-Host "[4/6] Deleting stale .next Turbopack cache..." -ForegroundColor Yellow
    Remove-Item -LiteralPath $nextDir -Recurse -Force
} else {
    Write-Host "[4/6] .next cache already clean." -ForegroundColor Green
}

# 5) Verify clean Arabic UTF-8 in seed.ts before seeding
$seedPath = Join-Path $root "src\cms\seed.ts"
$seedCheck = [System.IO.File]::ReadAllText($seedPath, [System.Text.Encoding]::UTF8)
if ($seedCheck.Contains([string][char]0x00C3)) {
    throw "seed.ts still contains mojibake! Make sure ace-12-hotfix-cinema-utf8-auth.zip was extracted first."
}
Write-Host "[5/6] Verified seed.ts is clean UTF-8 Arabic." -ForegroundColor Green

# 6) Run clean UTF-8 seed with real studio product images
Write-Host "[6/6] Running clean pnpm seed (replaces mojibake & cartoon SVGs with real studio WebP)..." -ForegroundColor Yellow
$env:NODE_OPTIONS = "--conditions=react-server"
pnpm seed
if ($LASTEXITCODE -ne 0) {
    throw "pnpm seed failed (check internet stability to Supabase and re-run: pnpm seed)."
}

Write-Host "`nALL FIXED! Now run: pnpm dev" -ForegroundColor Green
Write-Host "Then hard-refresh browser (Ctrl + Shift + R) on http://localhost:3344/ar and http://localhost:3344/ar/login" -ForegroundColor Cyan
