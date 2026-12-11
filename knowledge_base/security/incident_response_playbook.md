# Security Incident Response Playbook

## 1. Detection and Triage
Report suspected security incidents immediately to the Security Operations Center (SOC) within 15 minutes of detection.
Classify severity from Sev-1 (active data exposure or production compromise) to Sev-4 (low-impact policy warning).

## 2. Containment and Eradication
Revoke compromised API tokens and rotate affected service credentials immediately.
Preserve audit logs and system snapshots before terminating suspicious workloads.

## 3. Post-Incident Review
Publish a blameless post-mortem article within 5 business days detailing root cause, timeline, and preventive action items.
