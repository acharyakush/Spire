function Show-Tree {
    param(
        [string]$Path = ".",
        [string]$Indent = "",
        [string[]]$Exclude = @("node_modules", ".git")
    )

    $resolvedPath = Resolve-Path -LiteralPath $Path
    $items = @(Get-ChildItem -LiteralPath $resolvedPath -Force |
        Where-Object { $Exclude -notcontains $_.Name } |
        Sort-Object PSIsContainer -Descending)

    $count = $items.Count
    for ($i = 0; $i -lt $count; $i++) {
        $item   = $items[$i]
        $isLast = ($i -eq $count - 1)
        $connector = if ($isLast) { "+-- " } else { "|-- " }

        Write-Output "$Indent$connector$($item.Name)"

        if ($item.PSIsContainer) {
            $newIndent = $Indent + $(if ($isLast) { "    " } else { "|   " })
            Show-Tree -Path $item.FullName -Indent $newIndent -Exclude $Exclude
        }
    }
}

# Usage - Show-Tree -Path "D:\Signiix Advisors\Aspire"