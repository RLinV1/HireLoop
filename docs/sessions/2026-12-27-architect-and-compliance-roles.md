# Architect and compliance roles

- Two new roles, Architect and Compliance Specialist (73 in all). Compliance jobs were under Paralegal.
- Physicians are Clinician, statisticians Data Scientist, social work Social Worker, and other scientists Research Scientist.
- "Architect" is also a software title, so each technical kind ("solution architect") is an alias of its own role, and phrases such as "data architecture" are in `NOT_ROLES`.
- Checked against 13,749 live US titles: 70 gained a role and 46 others changed, each read by hand.
- Migration `a8f3d5c7e214` must run before the new code. Stored jobs get the new roles the next time their board or list is read.
- Left: 2,566 of those titles (19%) still name no role, mostly "Team Member", "Project Engineer" and "Test Engineer".
