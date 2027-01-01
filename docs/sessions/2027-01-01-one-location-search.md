# One Location search box (2027-01-01)

- Raymond asked for it: State or Country and City were two boxes.
- `jobs/location-search.tsx` replaces `near-city.tsx`, in All Filters and the Location menu. Distance stays beside it and is off until a city is picked.
- `SearchPicker` takes `suggest`, which adds options as the person types, and a `note` on each option ("City", "State"): "New York" is a state and "New York, NY" a city.
- `pickLocations` keeps the rule that a city takes off its state and a state its cities.
- The menu keeps its Country and State lists, for browsing.
