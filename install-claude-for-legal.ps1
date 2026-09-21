# Installs the full "Claude for Legal" plugin package (all 13 practice-area plugins).
# Run this once from a PowerShell prompt with the Claude Code CLI already installed:
#   .\install-claude-for-legal.ps1
# After it finishes, restart Claude Code, then run each plugin's cold-start
# interview (e.g. /commercial-legal:cold-start-interview) to build its practice
# profile. Connector authorizations (DocuSign, Box, Slack, etc.) still require
# a manual approval click per service the first time each is used.

$ErrorActionPreference = "Stop"

Write-Host "Adding claude-for-legal marketplace..."
claude plugin marketplace add anthropics/claude-for-legal

$plugins = @(
    "commercial-legal",
    "corporate-legal",
    "employment-legal",
    "privacy-legal",
    "product-legal",
    "regulatory-legal",
    "ai-governance-legal",
    "ip-legal",
    "litigation-legal",
    "legal-clinic",
    "law-student",
    "legal-builder-hub",
    "cocounsel-legal"
)

foreach ($plugin in $plugins) {
    Write-Host "Installing $plugin..."
    claude plugin install "$plugin@claude-for-legal"
}

Write-Host "Done. Restart Claude Code, then run each plugin's cold-start interview."
