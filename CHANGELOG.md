# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

<!-- Every PR that changes behavior adds a line under Unreleased, in the matching group: Added,
Changed, Deprecated, Removed, Fixed, Security. Write for users, not commits. A PR with no
user-visible change takes the skip-changelog label instead (CI: ci / changelog). On release,
rename Unreleased to [X.Y.Z] - YYYY-MM-DD and add a compare link below. -->

## [Unreleased]

### Added
- Placeholder home page for the km ↔ mi converter, served at `/`, on a Next.js 16 app.
- Kilometre ⇄ mile converter at `/`: type in either field to see the other update live, with a
  spoken result line and clear errors for non-numbers, negative distances and values above 10^15.

[unreleased]: https://github.com/<owner>/<repo>/commits/main
