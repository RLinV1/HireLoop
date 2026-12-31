## ADDED Requirements

### Requirement: Images on each release
Each release SHALL publish the API and web images for amd64 and arm64 under its version, and SHALL offer a Compose file that runs them without building. Building from source SHALL stay possible.

#### Scenario: Running a release without building
- **WHEN** a self-hoster starts the stack with the release Compose file
- **THEN** Compose downloads the images of that version and builds nothing

#### Scenario: Developing
- **WHEN** a developer starts the stack with `--build`
- **THEN** both images are built from their files

### Requirement: The website reads its settings when it starts
The web image SHALL read its public address, sign-in service, bot check key, logo client and extension link when it starts, on pages built ahead of time too. A setting left empty SHALL count as off.

#### Scenario: A new address
- **WHEN** a self-hoster changes `SITE_URL` and starts the stack again
- **THEN** the pages use the new address with no new build
