## ADDED Requirements

### Requirement: Architects, compliance and science jobs have their own role

HireLoop SHALL file building and landscape architecture under Architect, compliance and regulatory jobs under Compliance Specialist, physicians under Clinician, statisticians under Data Scientist, social work under Social Worker, and scientists with no closer role under Research Scientist. A technical architect SHALL NOT be filed under Architect.

#### Scenario: Building architecture
- **WHEN** a job titled "Entry Level Architecture Designer" is imported
- **THEN** the Role filter finds it under Architect

#### Scenario: Technical architecture
- **WHEN** a job titled "Solution Architect Intern" is imported
- **THEN** the Role filter finds it under Solutions Engineer and not under Architect

#### Scenario: Clinical social work
- **WHEN** a job titled "Registered Clinical Social Work Intern" is imported
- **THEN** its only role is Social Worker

#### Scenario: A developer who writes no software
- **WHEN** a job titled "R&D Junior Formulation Developer" is imported
- **THEN** its only role is Research Scientist
