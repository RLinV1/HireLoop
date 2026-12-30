# ats-score Specification

## Purpose
Scores how well a resume reads to a hiring system for one job posting, and decides which skills it shows.

## Requirements

### Requirement: A skill counts only when the text names it
The ATS score and Tailor SHALL use the same rule to decide whether a resume shows a skill.

#### Scenario: A word that only looks like a skill
- **WHEN** a resume says C++, R&D and "go to market" and the posting asks for C, R and Go
- **THEN** none of the three counts as shown

#### Scenario: Another spelling
- **WHEN** a resume says ReactJS and the posting asks for React
- **THEN** both the score and Tailor show React as matched

### Requirement: A choice of skills asks for one
The ATS score SHALL treat skills joined by "or" as one ask.

#### Scenario: One of them is shown
- **WHEN** a posting asks for "Python, Java, or C++" and the resume shows Python
- **THEN** Java and C++ are not listed as missing

### Requirement: Results are measures
The ATS score SHALL count a bullet as measured only when it states an amount.

#### Scenario: A version is no result
- **WHEN** a bullet's only number is in "Python 3" or a year
- **THEN** the bullet does not count as measured

### Requirement: Tailor keeps the bullet's own amounts
Tailor SHALL keep a rewording that repeats an amount its bullet states.

#### Scenario: An amount with a unit
- **WHEN** a bullet says "50K+ downloads" and the rewording says "50K+ downloads"
- **THEN** the rewording is kept
