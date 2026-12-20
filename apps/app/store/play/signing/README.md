# Upload key (git-ignored)

This folder holds Blanche's Android upload key once it is made, and nothing else goes into git from here:

- `upload-key.jks` — the key (PKCS12, alias `blanche-upload`, RSA 2048, valid 10 000 days)
- `upload.properties` — `storeFile`, `storePassword`, `keyAlias`, `keyPassword` (the password is random and lives
  only in this file; nobody types or reads it)

Make it once with `../make-upload-key.sh`. Then keep a copy of both files somewhere safe (the owner's password
manager): every update on Google Play must be signed with the same upload key. With Play App Signing (on by default
for new apps) Google holds the app's signing key itself, and a lost upload key can be replaced through Play Console.

`plugins/withReleaseSigning.js` points the release build at `upload.properties` here (or at the file named in
`BLANCHE_SIGNING`).
