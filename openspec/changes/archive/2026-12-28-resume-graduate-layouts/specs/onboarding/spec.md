## ADDED Requirements

### Requirement: Resumes of graduates and other job types keep their schools and jobs
The resume reader SHALL read the section headings of fields outside tech as their own sections. It SHALL give each degree its own school when the two share a line or the degree is above the school. It SHALL read a graduation year with no month as the school's end date.

#### Scenario: Legal experience after education
- **WHEN** a "LEGAL EXPERIENCE" section follows the schools
- **THEN** its entries are jobs, and none is saved as a school

#### Scenario: Two degrees, each on one line
- **WHEN** a resume lists "Ph.D. in Chemistry, Lakeside University, 2021 – 2026" and "B.S. in Biology, Harbor College, 2015 – 2019"
- **THEN** each school keeps its own name, degree, field and dates

#### Scenario: A degree above its school
- **WHEN** "Bachelor of Science in Nursing (BSN)  May 2026" is above "Lakeside University, Albany, NY"
- **THEN** the school is Lakeside University in Albany, NY and the field of study is Nursing

#### Scenario: A year alone
- **WHEN** a school's line ends in "2022" or "Class of 2022"
- **THEN** the school ends in 2022, marked as a year with no month
