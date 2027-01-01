## ADDED Requirements

### Requirement: The hero has a moving background
The home page's first section SHALL draw a quiet field of small dots, with a slow wave moving through it, behind its words and its loop. No other section SHALL draw them. Text on them SHALL keep a contrast of at least 4.5:1 in both themes.

#### Scenario: A browser that draws 3D
- **WHEN** a visitor opens the home page in Chrome with motion allowed
- **THEN** a slow wave moves through the dots behind the loop, and the inside of the loop stays clear

#### Scenario: No 3D
- **WHEN** the visitor asks for reduced motion, or the browser is Safari's engine or has no WebGL
- **THEN** the same dots stand still
