# job-roles Specification

## Purpose

Which roles a job gets from its title, so the Role filter finds jobs in every field and not only software (`backend/app/services/role_resolver.py`).

## Requirements

### Requirement: Roles for jobs in every field

HireLoop SHALL give every job at least one role, from a list that covers jobs
outside software. A title that names no role SHALL get the role of a field word it
holds, then of a broad word such as "Engineer" or "Analyst", and Other when it
holds none. Other SHALL be listed last and SHALL NOT be a search word.

#### Scenario: A job outside software
- **WHEN** a job titled "Associate Attorney" is imported
- **THEN** the Role filter finds it under Attorney

#### Scenario: Only the field is named
- **WHEN** a job titled "Retail Team Member" is imported
- **THEN** the Role filter finds it under Retail Associate

#### Scenario: A field beside a named role
- **WHEN** a job titled "Software Engineer, Legal Technology" is imported
- **THEN** its only role is Software Engineer

#### Scenario: Only a broad word
- **WHEN** a job titled "Project Engineer Intern" is imported
- **THEN** the Role filter finds it under General Engineer

#### Scenario: Neither a role nor a field
- **WHEN** a job titled "Team Member" is imported
- **THEN** the Role filter finds it under Other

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

### Requirement: New role words reach every listed job

When the jobs service starts, HireLoop SHALL file every listed job again by its title, so a job whose board has not changed gets the roles the current version gives it.

#### Scenario: An unchanged board
- **WHEN** a new version knows a word in the title of a job imported earlier, and the job's board has not changed
- **THEN** the job has the new role once the service has started
