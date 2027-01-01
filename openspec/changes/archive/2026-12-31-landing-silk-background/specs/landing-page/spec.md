## ADDED Requirements

### Requirement: The hero has a moving background
The home page's first section SHALL draw slowly moving folds of colour behind its words and its loop. No other section SHALL draw them. Text on them SHALL keep a contrast of at least 4.5:1 in both themes.

#### Scenario: A browser that draws 3D
- **WHEN** a visitor opens the home page in Chrome with motion allowed
- **THEN** the folds move behind the loop and lean with the mouse

#### Scenario: No 3D
- **WHEN** the visitor asks for reduced motion, or the browser is Safari's engine or has no WebGL
- **THEN** a still blend of the same colours stands in their place
