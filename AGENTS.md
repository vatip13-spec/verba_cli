# Independent extensions with an identical shared server

These are independently installed, updated and distributed extensions:
- https://github.com/vatip13-spec/verba_cli
- https://github.com/vatip13-spec/veereubaa_cli

Do not merge them into one extension or require users to install both. Publish
one extension to its own existing repository when requested; publish both
separately when both are authorized. Include the complete server-plugin in
EACH repository and EACH individual ZIP. A combined ZIP is optional only when
explicitly requested by the user.

The server is shared. Treat verba_cli/server-plugin as its maintained source.
When changing the server, obtain both repositories and copy the complete
server-plugin to the peer. Both directories and install-server.sh MUST be
byte-identical, including engine support versions, package metadata, licenses,
notices and tests. Either extension's server must support BOTH variants. Never
tell users to prefer the server from one extension.

Keep prompts and engine files unchanged unless the user authorized changes.
Browser display versions are independent from compiled engine versions. Do
not bump one server's supported engine version merely because the extension
has a new display version. SHARED-SERVER-RELEASE.json tracks only the common
server and engine compatibility, not paired frontend release versions.

After synchronizing shared files, update matching server metadata and run:
    node tools/check-shared-server.cjs --peer /path/to/peer --write-lock
    node tools/check-shared-server.cjs --peer /path/to/peer
Run relevant tests on BOTH extensions after server changes. The check must
compare the entire file set and hashes, not only the server version string.
For frontend-only updates, the other frontend's display version need not change.

Before publishing, verify server parity in both local source trees. Include the
same server files in every repository authorized for upload. Publish only the
actions authorized by the user; a ZIP request does not authorize a GitHub push.
Preserve existing Library identity when updating the individual ZIP artifacts.
