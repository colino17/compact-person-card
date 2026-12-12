# Compact Person Card Card
A custom card for [Home Assistant](https://www.home-assistant.io/) designed to display person statuses.

## How to Install
1. Open the "Marketplace" from Home Assistant Settings.
2. Choose the "Add from link" option in the top right and add [https://github.com/colino17/compact-person-card](https://github.com/colino17/compact-person-card)
3. Install the newly added card in the same manner as any other Marketplace item.

## How to Configure
All settings can be configured via the UI, or via YAML. An example of the latter is below:

```yaml
type: custom:people-card
hours_to_show: 2
people:
  - person.bob
  - person.anna
toggle:
  entity: input_boolean.guestmode
  name: Guests
  icon: mdi:account-plus
```

## Screenshots
<img width="548" height="407" alt="Screenshot_2026-12-12_01-54-06" src="https://github.com/user-attachments/assets/4a7e6e58-8275-47a0-b7fc-045d3368f686" />

## Disclosure
Claude was heavily used to assist the development of the subject code.
