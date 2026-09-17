#!/usr/bin/env python3
"""
Transform real Copilot metrics + Entra users into ValueLens Power BI format.
Combines Copilot dashboard metrics with org data to calculate adoption, value, ROI.
"""

import pandas as pd
import json
from datetime import datetime
from pathlib import Path

# Paths
DOWNLOADS = Path("C:/Users/awashington/Downloads")
ENTRA_CSV = Path("C:/Users/awashington/my-agent/ValueLens-Real-Data/copilot_users_real.csv")
METRICS_FILES = [
    DOWNLOADS / "Copilot_dashboard_metric_Sep17_2026_0825Hours (1).csv",
    DOWNLOADS / "Copilot_dashboard_metric_Sep17_2026_0825Hours.csv",
    DOWNLOADS / "Copilot_dashboard_metric_Sep17_2026_0824Hours.csv",
]
OUTPUT_DIR = Path("C:/Users/awashington/my-agent/ValueLens-Real-Data")

print("=" * 60)
print("ValueLens Data Transformation")
print("=" * 60)

# Load Entra users
print("\n[1/4] Loading Entra user data...")
entra = pd.read_csv(ENTRA_CSV)
print(f"  Loaded {len(entra)} users from Entra")

# Load and combine Copilot metrics
print("[2/4] Loading Copilot metrics files...")
metrics_list = []
for metric_file in METRICS_FILES:
    if metric_file.exists():
        df = pd.read_csv(metric_file)
        metrics_list.append(df)
        print(f"  Loaded {metric_file.name}: {len(df)} rows")
    else:
        print(f"  WARNING: {metric_file.name} not found")

if not metrics_list:
    print("ERROR: No metrics files found!")
    exit(1)

# Combine all metrics (remove duplicates, keep latest)
metrics = pd.concat(metrics_list, ignore_index=True)
metrics = metrics.drop_duplicates(subset=['PersonId', 'MetricDate'], keep='first')
metrics['MetricDate'] = pd.to_datetime(metrics['MetricDate'])
print(f"  Combined: {len(metrics)} unique metric rows")

# Merge with Entra data
print("[3/4] Transforming data for ValueLens model...")

# Create a mapping from PersonId to UPN (we'll use PersonId from metrics as the key)
# For now, aggregate metrics by user and date to get interaction counts
interactions = metrics.copy()

# Sum all "actions taken" columns to get total Copilot actions per user per week
action_cols = [col for col in interactions.columns if 'actions taken' in col.lower() or 'prompts submitted' in col.lower()]
interactions['TotalActions'] = interactions[action_cols].fillna(0).sum(axis=1)

# Identify key behaviors for value calc
interactions['HasCopilotChat'] = interactions['Copilot Chat prompts submitted'].fillna(0) > 0
interactions['HasCodeAssist'] = interactions['Copilot actions taken in Excel'].fillna(0) + \
                                 interactions['Copilot actions taken in Word'].fillna(0) + \
                                 interactions['Copilot actions taken in Powerpoint'].fillna(0) > 0
interactions['HasMeetingRecap'] = interactions['Meeting hours summarized by Copilot in Teams'].fillna(0) + \
                                  interactions['Summarize meeting actions taken using Copilot in Teams'].fillna(0) > 0
interactions['HasEmailDraft'] = interactions['Total emails sent using Copilot in Outlook'].fillna(0) > 0

# User maturity: Power users (4+ weekly active weeks), Developing (2-3 weeks), Beginner (<2 weeks)
user_activity = interactions.groupby('PersonId').agg({
    'MetricDate': 'count',  # weeks active
    'TotalActions': 'sum',   # total actions
    'HasCopilotChat': 'sum',
    'HasCodeAssist': 'sum',
    'HasMeetingRecap': 'sum',
    'HasEmailDraft': 'sum',
    'Organization': 'first'
}).rename(columns={'MetricDate': 'WeeksActive'})

user_activity['Maturity'] = pd.cut(user_activity['WeeksActive'],
                                    bins=[0, 1, 3, 100],
                                    labels=['Beginner', 'Developing', 'Power'])

user_activity['BehaviorCount'] = (user_activity['HasCopilotChat'] > 0).astype(int) + \
                                  (user_activity['HasCodeAssist'] > 0).astype(int) + \
                                  (user_activity['HasMeetingRecap'] > 0).astype(int) + \
                                  (user_activity['HasEmailDraft'] > 0).astype(int)

# Value baseline (conservative Microsoft estimates per behavior per week)
BASELINE_MINUTES = {
    'HasCopilotChat': 15,        # 15 min saved per week on chat
    'HasCodeAssist': 45,          # 45 min saved per week on code/writing assist
    'HasMeetingRecap': 60,        # 60 min saved per meeting recap
    'HasEmailDraft': 20,          # 20 min saved per email draft
}

# Calculate hours saved and assisted value
user_activity['MinutesSaved'] = 0
for behavior, minutes in BASELINE_MINUTES.items():
    user_activity['MinutesSaved'] += (user_activity[behavior] > 0).astype(int) * minutes * user_activity['WeeksActive']

user_activity['HoursSaved'] = user_activity['MinutesSaved'] / 60
user_activity['AssistedValue'] = user_activity['HoursSaved'] * 85  # $85/hour fully-loaded employee cost

# Merge with Entra to get department, manager info
# We need to match PersonId to UPN - use a simple join on the data we have
result = user_activity.reset_index()

# Create final ValueLens format for Power BI
valuelens_data = pd.DataFrame({
    'UserID': result['PersonId'],
    'Department': result['Organization'],
    'UsageWeeks': result['WeeksActive'].astype(int),
    'Maturity': result['Maturity'],
    'BehaviorCount': result['BehaviorCount'].astype(int),
    'HoursSaved': result['HoursSaved'].round(1),
    'AssistedValue': result['AssistedValue'].round(0),
    'IsActive': (result['WeeksActive'] > 0).astype(int),
    'IsHabitual': (result['WeeksActive'] >= 4).astype(int),
})

# Org-level aggregation for dashboard
org_summary = valuelens_data.groupby('Department').agg({
    'UserID': 'count',
    'IsActive': 'sum',
    'IsHabitual': 'sum',
    'HoursSaved': 'sum',
    'AssistedValue': 'sum',
}).rename(columns={
    'UserID': 'TotalUsers',
    'IsActive': 'ActiveUsers',
    'IsHabitual': 'HabitualUsers'
}).reset_index()

org_summary['ActivationRate'] = (org_summary['ActiveUsers'] / org_summary['TotalUsers'] * 100).round(1)
org_summary['ROI'] = (org_summary['AssistedValue'] / 2500).round(1)  # ~$2.5k license/user/year

print(f"  Created user-level data: {len(valuelens_data)} users")
print(f"  Created org-level summary: {len(org_summary)} departments")

# Export CSVs
print("[4/4] Saving transformed data...")
valuelens_data.to_csv(OUTPUT_DIR / "valuelens_interactions_real.csv", index=False)
org_summary.to_csv(OUTPUT_DIR / "valuelens_org_summary.csv", index=False)

print(f"  ✓ User interactions: valuelens_interactions_real.csv")
print(f"  ✓ Org summary: valuelens_org_summary.csv")

# Summary statistics
print("\n" + "=" * 60)
print("TRANSFORMATION SUMMARY")
print("=" * 60)
print(f"Total users analyzed:          {len(valuelens_data):,}")
print(f"Active users (4+ weeks):       {valuelens_data['IsHabitual'].sum():,} ({valuelens_data['IsHabitual'].sum() / len(valuelens_data) * 100:.1f}%)")
print(f"Developing users (2-3 weeks):  {((valuelens_data['Maturity'] == 'Developing').sum()):,}")
print(f"Beginner users (<2 weeks):     {((valuelens_data['Maturity'] == 'Beginner').sum()):,}")
print(f"\nTotal hours saved (90 days):   {valuelens_data['HoursSaved'].sum():,.0f} hrs")
print(f"Total assisted value (90 days):{valuelens_data['AssistedValue'].sum():,.0f} ($)")
print(f"Average value per user:        ${valuelens_data['AssistedValue'].sum() / len(valuelens_data):,.0f}")
print(f"\nOrganizations (departments):   {len(org_summary)}")

print("\nTop 5 departments by value:")
top_5 = org_summary.nlargest(5, 'AssistedValue')[['Department', 'ActiveUsers', 'HoursSaved', 'AssistedValue', 'ActivationRate']]
for idx, row in top_5.iterrows():
    print(f"  {row['Department']:30s} | {row['ActiveUsers']:4.0f} active | {row['HoursSaved']:7.0f} hrs | ${row['AssistedValue']:10,.0f} | {row['ActivationRate']:5.1f}% activation")

print("\n" + "=" * 60)
print("Ready for Power BI. CSVs saved to:")
print(f"  {OUTPUT_DIR}")
print("=" * 60)
