# PowerShell script to create a merged file of Angular project code
# Save this as "create-angular-snapshot.ps1" in your project root directory

# Output file path
$outputFile = "angular-project-snapshot.txt"

# Clear or create the output file
"# ANGULAR PROJECT SNAPSHOT" | Out-File -FilePath $outputFile
"# Created: $(Get-Date)" | Out-File -FilePath $outputFile -Append
"" | Out-File -FilePath $outputFile -Append

# Define file patterns to include
$includePatterns = @(
    "*.ts", "*.js", "*.json", "*.html", "*.scss", "*.css", "*.md"
)

# Define directories and files to exclude
$excludePatterns = @(
    "node_modules", "dist", ".git", ".angular", "e2e",
    "coverage", "*.spec.ts", "*.min.js", "*.map"
)

# Important files to prioritize (will be included first)
$priorityFiles = @(
    "package.json", 
    "angular.json", 
    "tsconfig.json", 
    "src/main.ts", 
    "src/app/app.module.ts", 
    "src/app/app-routing.module.ts", 
    "src/app/app.component.ts", 
    "@environments/environment.ts"
)

# Function to check if a path should be excluded
function ShouldExclude($path) {
    # Directly check for asset and additional-resources folders
    if ($path -like "assets*" -or 
        $path -like "*/assets*" -or 
        $path -like "@assets*" -or 
        $path -like "additional-resources*" -or 
        $path -like "*/additional-resources*") {
        Write-Host "Excluding: $path" -ForegroundColor Yellow
        return $true
    }
    
    # Check for other excluded patterns
    foreach ($pattern in $excludePatterns) {
        if ($path -like "*$pattern*") {
            return $true
        }
    }
    return $false
}

# Function to append a file to the output
function AppendFileToOutput($filePath) {
    if (ShouldExclude $filePath) {
        return
    }

    $extension = [System.IO.Path]::GetExtension($filePath)
    $includeFile = $false

    foreach ($pattern in $includePatterns) {
        if ($filePath -like $pattern) {
            $includeFile = $true
            break
        }
    }

    if (-not $includeFile) {
        return
    }

    # Check if file is binary
    try {
        $fileContent = Get-Content -Path $filePath -Raw -ErrorAction Stop
        if ($null -eq $fileContent) {
            return
        }

        # Check for binary content (simple heuristic)
        if ($fileContent -match "[\x00-\x08\x0B\x0C\x0E-\x1F]") {
            Write-Host "Skipping binary file: $filePath"
            return
        }
    }
    catch {
        Write-Host "Error reading file $filePath : $_"
        return
    }

    # Append file content to output
    "" | Out-File -FilePath $outputFile -Append
    "========== FILE: $filePath ==========" | Out-File -FilePath $outputFile -Append
    $fileContent | Out-File -FilePath $outputFile -Append
    "" | Out-File -FilePath $outputFile -Append
}

# First process priority files
Write-Host "Processing priority files..."
foreach ($file in $priorityFiles) {
    if (Test-Path $file) {
        Write-Host "Adding priority file: $file"
        AppendFileToOutput $file
    }
}

# Then process all other relevant files
Write-Host "Scanning project files..."
$allFiles = Get-ChildItem -Recurse -File | Select-Object -ExpandProperty FullName

# Convert to relative paths
$projectRoot = (Get-Location).Path
$allFiles = $allFiles | ForEach-Object { $_.Substring($projectRoot.Length + 1).Replace("\", "/") }

# Debug output for testing exclusion patterns
Write-Host "Testing exclusion patterns on a few files:"
$sampleFiles = $allFiles | Select-Object -First 10
foreach ($file in $sampleFiles) {
    $excluded = ShouldExclude $file
    Write-Host "$file - Excluded: $excluded"
}

# Filter out priority files (already processed)
$remainingFiles = $allFiles | Where-Object { $priorityFiles -notcontains $_ }

# Process remaining files
$fileCount = 0
$skippedCount = 0
foreach ($file in $remainingFiles) {
    # Skip files already processed
    if ($priorityFiles -contains $file) {
        continue
    }
    
    if (ShouldExclude $file) {
        $skippedCount++
        if ($skippedCount % 500 -eq 0) {
            Write-Host "Skipped $skippedCount files..."
        }
        continue
    }
    
    AppendFileToOutput $file
    $fileCount++
    
    if ($fileCount % 100 -eq 0) {
        Write-Host "Processed $fileCount files..."
    }
}

Write-Host "File snapshot created at: $outputFile"
Write-Host "Total files processed: $fileCount"
Write-Host "Total files skipped: $skippedCount"
Write-Host "You can now open this file and copy its contents for analysis."