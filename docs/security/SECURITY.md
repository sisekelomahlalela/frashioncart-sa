# Local demo security notes

FrashionCart's current mode is a local development demo. It uses browser storage for profile and
application data; browser storage is not encrypted or suitable for secrets.

- Do not enter real passwords, identity documents, payment details, or banking information.
- The local admin mode is an unrestricted demo role, not real authorization.
- Do not expose this application as a production service or treat local data as backed up.
- Clear the site's browser storage to remove local demo data.
