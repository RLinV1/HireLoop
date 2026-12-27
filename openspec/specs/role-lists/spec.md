# role-lists Specification

## Purpose

The order in which the website and the apps list job roles.

## Requirements

### Requirement: Roles are listed by popularity

`GET /jobs/facets` and `GET /jobs/roles` SHALL list Software Engineer first, then
every other role by its number of open postings on the Jobs page, most first, and
roles with equal counts from A to Z. The website's and the phone apps' role
lists SHALL keep that order.

#### Scenario: A role has more postings than Software Engineer
- **WHEN** Sales Representative has 1,271 open postings, Software Engineer 957 and Nurse 826
- **THEN** the Role filter lists Software Engineer, Sales Representative, then Nurse

#### Scenario: Two roles have the same number of postings
- **WHEN** Accountant and Data Analyst each have 41 open postings
- **THEN** Accountant is listed before Data Analyst
