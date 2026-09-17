# New-IXSUSEmployeesDynamicDL.ps1
# Creates the dynamic distribution group "IXS-US-Employees" and sets owners / send-on-behalf.
# Run in an Exchange Online PowerShell session (Connect-ExchangeOnline) by someone with
# Exchange admin rights. Requires the caller to be a recipient management admin.
#
# BEFORE RUNNING: verify the exact values of the Company attribute in Entra ID/AD for the
# two entities (gfxsolutions.com, ixscoatings.com) — the values below ("GFX Solutions",
# "IXS Coatings") are best guesses from context, not confirmed against the directory.
# Check with:
#   Get-User -ResultSize 50 | Select DisplayName, Company, CountryOrRegion | Sort Company -Unique
# and adjust -eq values below to match exactly (case doesn't matter, but spelling/punctuation does).

# --- Connect (device code auth — no local browser/credential prompt needed) ---
if (-not (Get-Module -ListAvailable -Name ExchangeOnlineManagement)) {
    Install-Module -Name ExchangeOnlineManagement -Scope CurrentUser -Force
}
Import-Module ExchangeOnlineManagement
Connect-ExchangeOnline -Device

# --- Config ---
$GroupName        = "IXS-US-Employees"
$GroupAlias       = "IXS-US-Employees"
$GroupDisplayName = "IXS US Employees"
$PrimarySmtp      = "IXS-US-Employees@ixscoatings.com"   # adjust domain if needed

$Owners = @(
    "awashington@ixscoatings.com",
    "yramirez@ixscoatings.com"    # Yaritza Ramirez, IT - AI Systems Analyst
)

$SendOnBehalfUser = "rmoore@ixscoatings.com"   # Roderick Moore, IT Project Manager

# --- Recipient filter: corporate (gfxsolutions.com / ixscoatings.com) US employees only ---
# Excludes personal Gmail/Yahoo/iCloud/Hotmail addresses by construction — the filter only
# ever matches mailboxes provisioned under the two corporate Company values, not arbitrary
# external SMTP addresses.
$RecipientFilter = {
    (RecipientType -eq 'UserMailbox') -and
    (
        (Company -eq 'GFX Solutions') -or
        (Company -eq 'IXS Coatings')
    ) -and
    (CountryOrRegion -eq 'United States')
}

# --- Create the dynamic distribution group ---
New-DynamicDistributionGroup `
    -Name $GroupName `
    -Alias $GroupAlias `
    -DisplayName $GroupDisplayName `
    -PrimarySmtpAddress $PrimarySmtp `
    -RecipientFilter $RecipientFilter `
    -RecipientContainer "ixscoatings.com/Users"   # adjust OU/container to match your tenant

# --- Owners (ManagedBy) ---
Set-DistributionGroup -Identity $GroupName -ManagedBy $Owners -BypassSecurityGroupManagerCheck

# --- Roderick: Send on Behalf (not Send As) ---
Set-DistributionGroup -Identity $GroupName -GrantSendOnBehalfTo @{Add=$SendOnBehalfUser}

# --- Verify ---
Get-DynamicDistributionGroup -Identity $GroupName | Format-List Name, PrimarySmtpAddress, RecipientFilter, ManagedBy, GrantSendOnBehalfTo
Get-Recipient -RecipientPreviewFilter (Get-DynamicDistributionGroup -Identity $GroupName).RecipientFilter | Measure-Object

# --- Disconnect ---
Disconnect-ExchangeOnline -Confirm:$false
