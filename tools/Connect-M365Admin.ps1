# Connect-M365Admin.ps1
# Reusable app-only connector for M365/Exchange Online admin PowerShell tasks.
# Uses OAuth2 client-credentials grant (no interactive browser, no WAM broker, no window
# handle needed) — sidesteps the interactive-auth issues hit with SA.Awashington entirely.
#
# Requires an Entra ID app registration with the "Exchange.ManageAsApp" application
# permission (admin-consented) AND that app's service principal added as a member of an
# Exchange RBAC role group (e.g. "Organization Management") via Add-RoleGroupMember.
# Credentials are never hardcoded here — pass them at call time.
#
# Usage:
#   . .\Connect-M365Admin.ps1
#   Connect-M365ExchangeOnline -TenantId <tenant guid> -ClientId <app client id> `
#       -ClientSecret <secret value> -Organization gfxsolutions.com

function Connect-M365ExchangeOnline {
    param(
        [Parameter(Mandatory)] [string]$TenantId,
        [Parameter(Mandatory)] [string]$ClientId,
        [Parameter(Mandatory)] [string]$ClientSecret,
        [Parameter(Mandatory)] [string]$Organization
    )

    if (-not (Get-Module -ListAvailable -Name ExchangeOnlineManagement)) {
        Install-Module -Name ExchangeOnlineManagement -Scope CurrentUser -Force -AllowClobber
    }
    Import-Module ExchangeOnlineManagement

    $tokenBody = @{
        client_id     = $ClientId
        client_secret = $ClientSecret
        scope         = "https://outlook.office365.com/.default"
        grant_type    = "client_credentials"
    }

    $tokenResponse = Invoke-RestMethod -Method Post `
        -Uri "https://login.microsoftonline.com/$TenantId/oauth2/v2.0/token" `
        -Body $tokenBody

    Connect-ExchangeOnline -AccessToken $tokenResponse.access_token -Organization $Organization -AppId $ClientId -ShowBanner:$false
}
